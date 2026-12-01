import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { db } from './db.js';
import { wrap, parse, err, settings } from './util.js';

export const publicRouter = Router();
const live = () => ({ published: true, OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] }); // scheduled drops
const isLive = p => p.published && (!p.publishAt || p.publishAt <= new Date());

publicRouter.get('/settings', wrap(async (q, res) => res.json(await settings())));

publicRouter.get('/products', wrap(async (req, res) => {
  const q = parse(z.object({
    q: z.string().max(60).optional(), activity: z.string().max(20).optional(), category: z.string().max(20).optional(),
    size: z.string().max(4).optional(), color: z.string().max(40).optional(), maxPrice: z.coerce.number().int().min(0).optional(),
    sort: z.enum(['new', 'best', 'lo', 'hi']).default('new'), page: z.coerce.number().int().min(1).max(500).default(1),
  }), req.query);
  const vf = {};
  if (q.size) vf.size = q.size;
  if (q.color) vf.color = q.color;
  const where = {
    ...live(),
    ...(q.activity && { activity: q.activity }), ...(q.category && { category: q.category }),
    ...(q.maxPrice != null && { price: { lte: q.maxPrice } }),
    ...((q.size || q.color) && { variants: { some: { ...vf, stock: { gt: 0 } } } }),
    ...(q.q && { AND: [{ OR: ['name', 'activity', 'category', 'fabric'].map(f => ({ [f]: { contains: q.q, mode: 'insensitive' } })) }] }),
  };
  const orderBy = { new: { createdAt: 'desc' }, best: { sold: 'desc' }, lo: { price: 'asc' }, hi: { price: 'desc' } }[q.sort];
  const [items, total] = await Promise.all([
    db.product.findMany({ where, orderBy, skip: (q.page - 1) * 24, take: 24, include: { variants: { select: { id: true, size: true, color: true, hex: true, stock: true } } } }),
    db.product.count({ where }),
  ]);
  res.json({ items, total });
}));

publicRouter.get('/products/:slug', wrap(async (req, res) => {
  const p = await db.product.findUnique({ where: { slug: req.params.slug }, include: { variants: { select: { id: true, size: true, color: true, hex: true, stock: true } } } });
  if (!p || !isLive(p)) throw err(404, 'Not found');
  res.json(p);
}));

function couponProblem(c, subtotal) {
  const now = new Date();
  if (!c || !c.active) return 'That code is not valid';
  if ((c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) return 'That code has expired';
  if (subtotal < c.minSubtotal) return `Minimum order is ${(c.minSubtotal / 100).toFixed(2)}`;
  if (c.maxUses != null && c.used >= c.maxUses) return 'That code has been fully used';
  return null;
}

publicRouter.post('/coupons/validate', rateLimit({ windowMs: 60e3, limit: 20 }), wrap(async (req, res) => {
  const b = parse(z.object({ code: z.string().max(40), subtotal: z.number().int().min(0) }), req.body);
  const c = await db.coupon.findUnique({ where: { code: b.code.toUpperCase() } });
  const bad = couponProblem(c, b.subtotal);
  if (bad) throw err(400, bad);
  res.json({ code: c.code, kind: c.kind, value: c.value });
}));

const OrderIn = z.object({
  email: z.string().email().max(200), name: z.string().min(2).max(100), phone: z.string().max(30).optional(),
  address: z.string().min(5).max(250), city: z.string().min(2).max(80),
  payMethod: z.enum(['COD']), // add 'CARD' only after a payment gateway (Stripe etc.) is connected. Never store card data.
  couponCode: z.string().max(40).optional(),
  items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) })).min(1).max(30),
});

// Prices, stock and discounts are ALL decided here on the server. The browser only sends variant ids and quantities.
publicRouter.post('/orders', rateLimit({ windowMs: 60 * 60e3, limit: 15 }), wrap(async (req, res) => {
  const b = parse(OrderIn, req.body);
  const want = new Map();
  for (const i of b.items) want.set(i.variantId, (want.get(i.variantId) || 0) + i.qty);
  const set = await settings();
  const order = await db.$transaction(async tx => {
    const vs = await tx.variant.findMany({ where: { id: { in: [...want.keys()] } }, include: { product: true } });
    if (vs.length !== want.size) throw err(400, 'An item is no longer available');
    let subtotal = 0, count = 0;
    const lines = [];
    for (const v of vs) {
      const qty = want.get(v.id);
      if (!isLive(v.product)) throw err(400, `${v.product.name} is unavailable`);
      const u = await tx.variant.updateMany({ where: { id: v.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } }); // atomic, no overselling
      if (u.count !== 1) throw err(409, `${v.product.name} (${v.size}) is out of stock`);
      await tx.product.update({ where: { id: v.productId }, data: { sold: { increment: qty } } });
      subtotal += v.product.price * qty; count += qty;
      lines.push({ variantId: v.id, name: v.product.name, size: v.size, color: v.color, unitPrice: v.product.price, qty });
    }
    let discount = count >= 3 ? Math.round(subtotal * 0.1) : 0; // automatic mix-and-match offer
    let couponCode = null;
    if (b.couponCode) {
      const c = await tx.coupon.findUnique({ where: { code: b.couponCode.toUpperCase() } });
      const bad = couponProblem(c, subtotal);
      if (bad) throw err(400, bad);
      const take = await tx.coupon.updateMany({ where: { id: c.id, ...(c.maxUses != null && { used: { lt: c.maxUses } }) }, data: { used: { increment: 1 } } });
      if (take.count !== 1) throw err(400, 'That code has been fully used');
      discount += c.kind === 'PERCENT' ? Math.round((subtotal - discount) * c.value / 100) : c.value;
      couponCode = c.code;
    }
    discount = Math.min(discount, subtotal);
    const net = subtotal - discount;
    const shipping = net >= set.freeShipping ? 0 : set.shippingFee;
    return tx.order.create({
      data: { number: 'HK' + crypto.randomInt(100000, 999999), email: b.email.toLowerCase(), name: b.name, phone: b.phone, address: b.address, city: b.city, payMethod: b.payMethod, subtotal, discount, shipping, total: net + shipping, couponCode, items: { create: lines } },
    });
  });
  res.status(201).json({ number: order.number, total: order.total });
}));
