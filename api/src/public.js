import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { limiter } from './limits.js';
import { db } from './db.js';
import { wrap, parse, err, settings, catImages } from './util.js';
import { editOrderItems } from './orderEdit.js';

export const publicRouter = Router();
const live = () => ({ published: true, OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] }); // scheduled drops
const isLive = p => p.published && (!p.publishAt || p.publishAt <= new Date());
const VSEL = { id: true, size: true, color: true, colorAr: true, hex: true, stock: true }; // never expose SKUs
const PAGE = 24;

publicRouter.get('/shipping-zones', wrap(async (q, res) => res.json(await db.shippingZone.findMany({ where: { active: true }, orderBy: [{ sort: 'asc' }, { name: 'asc' }], select: { id: true, name: true, nameAr: true, fee: true, freeAbove: true } }))));
publicRouter.get('/categories', wrap(async (q, res) => { const [cats, img] = await Promise.all([db.category.findMany({ where: { active: true }, orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }], select: { slug: true, name: true, nameAr: true, description: true, descriptionAr: true, sizes: true } }), catImages()]); res.json(cats.map(c => ({ ...c, image: img[c.slug] || '' }))); }));
publicRouter.get('/settings', wrap(async (q, res) => res.json(await settings())));

publicRouter.get('/products', wrap(async (req, res) => {
  const q = parse(z.object({
    q: z.string().max(60).optional(), activity: z.string().max(20).optional(), category: z.string().max(20).optional(),
    size: z.string().max(8).optional(), cat: z.string().max(80).optional(), color: z.string().max(40).optional(), maxPrice: z.coerce.number().int().min(0).optional(),
    slugs: z.string().max(2500).optional(), // wishlist: comma separated, max 24
    sort: z.enum(['new', 'best', 'lo', 'hi']).default('new'), page: z.coerce.number().int().min(1).max(500).default(1),
  }), req.query);
  const slugList = q.slugs ? q.slugs.split(',').map(x => x.trim()).filter(Boolean).slice(0, 24) : null;
  const vf = {};
  if (q.size) vf.size = q.size;
  if (q.color) vf.color = q.color;
  const where = {
    ...live(),
    ...(slugList && { slug: { in: slugList } }),
    ...(q.cat && { cat: { slug: q.cat } }), ...(q.activity && { activity: q.activity }), ...(q.category && { category: q.category }),
    ...(q.maxPrice != null && { price: { lte: q.maxPrice } }),
    ...((q.size || q.color) && { variants: { some: { ...vf, stock: { gt: 0 } } } }),
    ...(q.q && { AND: [{ OR: ['name', 'nameAr', 'activity', 'category', 'fabric'].map(f => ({ [f]: { contains: q.q, mode: 'insensitive' } })) }] }),
  };
  const orderBy = { new: { createdAt: 'desc' }, best: { sold: 'desc' }, lo: { price: 'asc' }, hi: { price: 'desc' } }[q.sort];
  const [items, total] = await Promise.all([
    db.product.findMany({ where, orderBy, skip: (q.page - 1) * PAGE, take: PAGE, include: { variants: { select: VSEL } } }),
    db.product.count({ where }),
  ]);
  res.json({ items, total, pageSize: PAGE });
}));

publicRouter.get('/products/:slug', wrap(async (req, res) => {
  const p = await db.product.findUnique({ where: { slug: req.params.slug }, include: { variants: { select: VSEL } } });
  if (!p || !isLive(p)) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  res.json(p);
}));

function couponProblem(c, subtotal) {
  const now = new Date();
  if (!c || !c.active) return ['COUPON_INVALID', 'That code is not valid'];
  if ((c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) return ['COUPON_EXPIRED', 'That code has expired'];
  if (subtotal < c.minSubtotal) return ['COUPON_MIN', `Minimum order is ${(c.minSubtotal / 100).toFixed(2)}`, { min: c.minSubtotal }];
  if (c.maxUses != null && c.used >= c.maxUses) return ['COUPON_USED_UP', 'That code has been fully used'];
  return null;
}
const couponErr = ([code, msg, details]) => err(400, msg, details, code);

publicRouter.post('/coupons/validate', limiter({ name: 'coupon', windowMs: 60e3, limit: 20, message: { error: 'Too many attempts', code: 'RATE_LIMITED' } }), wrap(async (req, res) => {
  const b = parse(z.object({ code: z.string().max(40), subtotal: z.number().int().min(0) }), req.body);
  const c = await db.coupon.findUnique({ where: { code: b.code.toUpperCase() } });
  const bad = couponProblem(c, b.subtotal);
  if (bad) throw couponErr(bad);
  res.json({ code: c.code, kind: c.kind, value: c.value, minSubtotal: c.minSubtotal });
}));

const OrderIn = z.object({
  email: z.string().email().max(200), name: z.string().min(2).max(100), phone: z.string().min(7).max(30), // needed for cash-on-delivery
  address: z.string().min(5).max(250), city: z.string().min(2).max(80),
  payMethod: z.enum(['COD']), // add 'CARD' only after a payment gateway (Stripe etc.) is connected. Never store card data.
  couponCode: z.string().max(40).optional(), zoneId: z.string().uuid().optional(),
  items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) })).min(1).max(30),
});

// 8 characters from an alphabet without 0/O/1/I: ~1e12 combinations, so collisions are practically impossible
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const orderNumber = () => 'HK' + Array.from(crypto.randomBytes(8), b => ALPHA[b % 32]).join('');

// Prices, stock and discounts are ALL decided here on the server. The browser only sends variant ids and quantities.
const ordersLimit = limiter({ name: 'orders', windowMs: 60 * 60e3, limit: 15, message: { error: 'Too many orders from this connection. Try again later.', code: 'RATE_LIMITED' } });
publicRouter.post('/orders', ordersLimit, wrap(async (req, res) => {
  const b = parse(OrderIn, req.body);
  const want = new Map();
  for (const i of b.items) want.set(i.variantId, (want.get(i.variantId) || 0) + i.qty);
  const set = await settings();
  for (let attempt = 0; ; attempt++) {
    try {
      const order = await db.$transaction(async tx => {
        const vs = (await tx.variant.findMany({ where: { id: { in: [...want.keys()] } }, include: { product: true } })).sort((a, b) => (a.id < b.id ? -1 : 1)); // same lock order for everyone: no deadlocks
        if (vs.length !== want.size) throw err(400, 'An item is no longer available', undefined, 'ITEM_UNAVAILABLE');
        let subtotal = 0, count = 0;
        const lines = [];
        for (const v of vs) {
          const qty = want.get(v.id);
          if (!isLive(v.product)) throw err(400, `${v.product.name} is unavailable`, { variantId: v.id }, 'ITEM_UNAVAILABLE');
          const u = await tx.variant.updateMany({ where: { id: v.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } }); // atomic, no overselling
          if (u.count !== 1) throw err(409, `${v.product.name} (${v.size}) is out of stock`, { variantId: v.id }, 'OUT_OF_STOCK');
          await tx.product.update({ where: { id: v.productId }, data: { sold: { increment: qty } } });
          subtotal += v.product.price * qty; count += qty;
          lines.push({ variantId: v.id, name: v.product.name, size: v.size, color: v.color, unitPrice: v.product.price, qty });
        }
        let discount = count >= 3 ? Math.round(subtotal * 0.1) : 0; // automatic mix-and-match offer
        let couponCode = null;
        if (b.couponCode) {
          const c = await tx.coupon.findUnique({ where: { code: b.couponCode.toUpperCase() } });
          const bad = couponProblem(c, subtotal);
          if (bad) throw couponErr(bad);
          const take = await tx.coupon.updateMany({ where: { id: c.id, ...(c.maxUses != null && { used: { lt: c.maxUses } }) }, data: { used: { increment: 1 } } });
          if (take.count !== 1) throw err(400, 'That code has been fully used', undefined, 'COUPON_USED_UP');
          discount += c.kind === 'PERCENT' ? Math.round((subtotal - discount) * c.value / 100) : c.value;
          couponCode = c.code;
        }
        discount = Math.min(discount, subtotal);
        const net = subtotal - discount;
        const zones = await tx.shippingZone.findMany({ where: { active: true } });
        let shipping, zoneName = '';
        if (zones.length) { // delivery areas are configured: the buyer must pick one, and its own fee applies
          const z = zones.find(x => x.id === b.zoneId);
          if (!z) throw err(400, 'Choose a delivery area', undefined, 'ZONE_REQUIRED');
          shipping = z.freeAbove != null && net >= z.freeAbove ? 0 : z.fee; zoneName = z.name;
        } else shipping = net >= set.freeShipping ? 0 : set.shippingFee;
        return tx.order.create({
          data: { number: orderNumber(), email: b.email.toLowerCase(), name: b.name, phone: b.phone, address: b.address, city: b.city, zone: zoneName, payMethod: b.payMethod, subtotal, discount, shipping, total: net + shipping, couponCode, items: { create: lines }, events: { create: { status: 'PENDING' } } },
        });
      });
      return res.status(201).json({ number: order.number, total: order.total });
    } catch (e) {
      const dupNumber = e?.code === 'P2002' && attempt < 3; // the (very unlikely) number clash: whole transaction rolled back, just retry
      if (!dupNumber) throw e;
    }
  }
}));

// What a customer may see about their own order (never the address, phone or email).
const publicOrder = o => ({
  number: o.number, status: o.status, editable: o.status === 'PENDING', createdAt: o.createdAt, city: o.city, zone: o.zone, payMethod: o.payMethod, couponCode: o.couponCode,
  subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total,
  items: o.items.map(i => ({ name: i.name, size: i.size, color: i.color, qty: i.qty, unitPrice: i.unitPrice })),
  events: (o.events ?? []).map(e => ({ status: e.status, note: e.note, createdAt: e.createdAt })),
});
const OINC = { items: true, events: { orderBy: { createdAt: 'asc' } } };
const trackLimit = limiter({ name: 'track', windowMs: 15 * 60e3, limit: 20, message: { error: 'Too many attempts', code: 'RATE_LIMITED' } });

// Customer order tracking. POST (not GET) so the email never lands in URLs or server logs.
// Number AND email must match; every miss gives the same answer. (An email alone is NOT enough: it would expose names, addresses and phones.)
publicRouter.post('/orders/track', trackLimit, wrap(async (req, res) => {
  const b = parse(z.object({ number: z.string().min(4).max(20), email: z.string().email().max(200) }), req.body);
  const o = await db.order.findUnique({ where: { number: b.number.trim().toUpperCase() }, include: OINC });
  if (!o || o.email !== b.email.toLowerCase()) throw err(404, 'Order not found', undefined, 'NOT_FOUND');
  res.json(publicOrder(o));
}));

// "My orders": the browser remembers the (number, email) pairs of its own orders and asks for all of them at once.
// Same rule as above for each pair; pairs that do not match are simply left out.
publicRouter.post('/orders/lookup', limiter({ name: 'lookup', windowMs: 15 * 60e3, limit: 40, message: { error: 'Too many attempts', code: 'RATE_LIMITED' } }), wrap(async (req, res) => {
  const b = parse(z.object({ orders: z.array(z.object({ number: z.string().min(4).max(20), email: z.string().email().max(200) })).min(1).max(20) }), req.body);
  const want = new Map(b.orders.map(x => [x.number.trim().toUpperCase(), x.email.toLowerCase()]));
  const rows = await db.order.findMany({ where: { number: { in: [...want.keys()] } }, include: OINC, orderBy: { createdAt: 'desc' } });
  res.json(rows.filter(o => want.get(o.number) === o.email).map(publicOrder));
}));

// Customer changes to their own order, allowed only while it is still new (the store has not confirmed it yet). Same number + email proof as tracking.
const editLimit = limiter({ name: 'orderedit', windowMs: 60 * 60e3, limit: 40, message: { error: 'Too many attempts', code: 'RATE_LIMITED' } });
const Proof = z.object({ number: z.string().min(4).max(20), email: z.string().email().max(200) });
const ownOrder = async b => {
  const o = await db.order.findUnique({ where: { number: b.number.trim().toUpperCase() }, include: OINC });
  if (!o || o.email !== b.email.toLowerCase()) throw err(404, 'Order not found', undefined, 'NOT_FOUND');
  return o;
};
publicRouter.post('/orders/edit-info', editLimit, wrap(async (req, res) => {
  const o = await ownOrder(parse(Proof, req.body));
  if (o.status !== 'PENDING') throw err(409, 'Order is no longer editable', undefined, 'ORDER_LOCKED');
  const vs = await db.variant.findMany({ where: { id: { in: o.items.map(i => i.variantId) } }, include: { product: { select: { name: true, images: true, variants: { select: VSEL } } } } });
  const m = new Map(vs.map(v => [v.id, v]));
  res.json({ version: o.version, items: o.items.map(i => { const v = m.get(i.variantId); return { variantId: i.variantId, qty: i.qty, name: i.name, unitPrice: i.unitPrice, size: i.size, color: i.color, gone: !v, image: v?.product.images[0] ?? null, options: v ? v.product.variants : [] }; }) });
}));
publicRouter.post('/orders/edit', editLimit, wrap(async (req, res) => {
  const b = parse(Proof.extend({ version: z.number().int().optional(), items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) })).min(1).max(30) }), req.body);
  const o = await ownOrder(b);
  const own = new Set(o.items.map(i => i.variantId)); // a customer may swap sizes / colours of the SAME products, not add new products
  const want = new Map(); for (const i of b.items) want.set(i.variantId, Math.min(10, (want.get(i.variantId) || 0) + i.qty));
  if (own.size) { const pv = await db.variant.findMany({ where: { id: { in: [...own] } }, select: { productId: true } }); const pids = pv.map(v => v.productId);
    const ok = await db.variant.count({ where: { id: { in: [...want.keys()] }, productId: { in: pids } } }); if (ok !== want.size) throw err(400, 'An item is no longer available', undefined, 'ITEM_UNAVAILABLE'); }
  const u = await editOrderItems(o.id, want, { version: b.version });
  res.json(publicOrder(u));
}));

// Shared / restored carts: turns (variantId, qty) pairs into display data. Only live products; quantities are capped by stock.
publicRouter.post('/cart/resolve', wrap(async (req, res) => {
  const b = parse(z.object({ items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) })).min(1).max(30) }), req.body);
  const vs = await db.variant.findMany({ where: { id: { in: b.items.map(i => i.variantId) } }, include: { product: true } });
  const qty = new Map(b.items.map(i => [i.variantId, i.qty]));
  res.json(vs.filter(v => isLive(v.product) && v.stock > 0).map(v => ({
    variantId: v.id, qty: Math.min(qty.get(v.id), v.stock), size: v.size, color: v.color, colorAr: v.colorAr, hex: v.hex, stock: v.stock,
    slug: v.product.slug, name: v.product.name, nameAr: v.product.nameAr, type: v.product.type, price: v.product.price, image: v.product.images[0] ?? null,
  })));
}));
