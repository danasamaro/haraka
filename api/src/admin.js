import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { db } from './db.js';
import { requireAuth, requireRole } from './auth.js';
import { wrap, parse, err, audit } from './util.js';
import { UPLOAD_DIR } from './config.js';

export const adminRouter = Router();
adminRouter.use(requireAuth); // every admin route needs a valid session first
const CONTENT = requireRole('CONTENT');        // products, images, coupons (super admin also passes)
const FULFIL = requireRole('FULFILLMENT');     // orders
const SUPER = requireRole();                   // staff, settings, stats, audit

// ---------- image upload: real content check, re-encoded, random name ----------
const mem = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
adminRouter.post('/upload', CONTENT, (req, res, next) => mem.single('file')(req, res, e => (e ? next(err(400, 'File too large or invalid')) : next())),
  wrap(async (req, res) => {
    if (!req.file) throw err(400, 'No file');
    const t = await fileTypeFromBuffer(req.file.buffer); // checks the bytes, not the extension
    if (!t || !['image/jpeg', 'image/png', 'image/webp'].includes(t.mime)) throw err(400, 'Only JPG, PNG or WebP images');
    const name = crypto.randomUUID() + '.webp';
    const out = await sharp(req.file.buffer).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer(); // re-encode strips hidden payloads
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), out); // swap for S3 / Supabase Storage in production
    audit(req.user, 'upload', 'image', name);
    res.status(201).json({ url: '/uploads/' + name });
  }));

// ---------- products ----------
const Var = z.object({ size: z.enum(['S', 'M', 'L', 'XL', 'ONE']), color: z.string().min(1).max(40), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/), sku: z.string().min(1).max(40), stock: z.number().int().min(0).max(100000) });
const Prod = z.object({
  name: z.string().min(1).max(120), slug: z.string().regex(/^[a-z0-9-]+$/).max(140).optional(), description: z.string().max(5000).default(''),
  type: z.enum(['tee', 'tank', 'hoodie', 'jacket', 'shorts', 'leggings', 'shoes', 'accessory']), category: z.enum(['Tops', 'Bottoms', 'Shoes', 'Accessories']),
  activity: z.enum(['Running', 'Gym', 'Tennis', 'Yoga']), fabric: z.string().max(120).default(''),
  price: z.number().int().min(0), compareAt: z.number().int().min(0).nullable().optional(),
  images: z.array(z.string().regex(/^\/uploads\/[0-9a-f-]{36}\.webp$/)).max(10).default([]),
  published: z.boolean().default(true), publishAt: z.coerce.date().nullable().optional(), variants: z.array(Var).min(1).max(60),
});
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100) || 'item';

adminRouter.get('/products', CONTENT, wrap(async (q, res) => res.json(await db.product.findMany({ orderBy: { createdAt: 'desc' }, include: { variants: true } }))));
adminRouter.post('/products', CONTENT, wrap(async (req, res) => {
  const { variants, slug, ...d } = parse(Prod, req.body);
  const p = await db.product.create({ data: { ...d, slug: slug || slugify(d.name) + '-' + crypto.randomBytes(2).toString('hex'), variants: { create: variants } }, include: { variants: true } });
  audit(req.user, 'create', 'product', p.name);
  res.status(201).json(p);
}));
adminRouter.put('/products/:id', CONTENT, wrap(async (req, res) => {
  const { variants, slug, ...d } = parse(Prod, req.body);
  const id = req.params.id;
  const old = await db.product.findUnique({ where: { id } });
  if (!old) throw err(404, 'Not found');
  await db.$transaction([
    db.variant.deleteMany({ where: { productId: id, sku: { notIn: variants.map(v => v.sku) } } }),
    ...variants.map(v => db.variant.upsert({ where: { sku: v.sku }, create: { ...v, productId: id }, update: { size: v.size, color: v.color, hex: v.hex, stock: v.stock } })),
    db.product.update({ where: { id }, data: { ...d, ...(slug && { slug }) } }),
  ]);
  audit(req.user, 'update', 'product', old.price !== d.price ? `${old.name}: price ${old.price} -> ${d.price}` : old.name);
  res.json({ ok: true });
}));
adminRouter.delete('/products/:id', CONTENT, wrap(async (req, res) => {
  const p = await db.product.delete({ where: { id: req.params.id } }).catch(() => null);
  if (!p) throw err(404, 'Not found');
  audit(req.user, 'delete', 'product', p.name);
  res.json({ ok: true });
}));

// ---------- orders ----------
const STATUS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
adminRouter.get('/orders', FULFIL, wrap(async (req, res) => {
  const q = parse(z.object({ status: z.enum(STATUS).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
  res.json(await db.order.findMany({ where: q.status ? { status: q.status } : {}, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * 50, take: 50, include: { items: true } }));
}));
adminRouter.patch('/orders/:id/status', FULFIL, wrap(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(STATUS) }), req.body);
  await db.$transaction(async tx => {
    const o = await tx.order.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!o) throw err(404, 'Not found');
    const back = ['CANCELLED', 'RETURNED'];
    if (back.includes(status) && !back.includes(o.status)) // put stock back once
      for (const i of o.items) await tx.variant.updateMany({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
    await tx.order.update({ where: { id: o.id }, data: { status } });
  });
  audit(req.user, 'order_status', 'order', `${req.params.id} -> ${status}`);
  res.json({ ok: true });
}));

// ---------- coupons ----------
const Coupon = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{3,30}$/), kind: z.enum(['PERCENT', 'FIXED']), value: z.number().int().min(1), minSubtotal: z.number().int().min(0).default(0), maxUses: z.number().int().min(1).nullable().optional(), active: z.boolean().default(true), startsAt: z.coerce.date().nullable().optional(), endsAt: z.coerce.date().nullable().optional() })
  .refine(c => c.kind !== 'PERCENT' || c.value <= 100, 'Percent must be 100 or less');
adminRouter.get('/coupons', CONTENT, wrap(async (q, res) => res.json(await db.coupon.findMany())));
adminRouter.post('/coupons', CONTENT, wrap(async (req, res) => {
  const d = parse(Coupon, req.body);
  const c = await db.coupon.create({ data: { ...d, code: d.code.toUpperCase() } });
  audit(req.user, 'create', 'coupon', c.code); res.status(201).json(c);
}));
adminRouter.put('/coupons/:id', CONTENT, wrap(async (req, res) => {
  const d = parse(Coupon, req.body);
  await db.coupon.update({ where: { id: req.params.id }, data: { ...d, code: d.code.toUpperCase() } });
  audit(req.user, 'update', 'coupon', d.code); res.json({ ok: true });
}));
adminRouter.delete('/coupons/:id', CONTENT, wrap(async (req, res) => {
  await db.coupon.delete({ where: { id: req.params.id } }).catch(() => { throw err(404, 'Not found'); });
  audit(req.user, 'delete', 'coupon', req.params.id); res.json({ ok: true });
}));

// ---------- settings, staff, stats, audit (super admin only) ----------
adminRouter.put('/settings', SUPER, wrap(async (req, res) => {
  const b = parse(z.object({ announcement: z.string().max(200), freeShipping: z.number().int().min(0), shippingFee: z.number().int().min(0) }), req.body);
  await db.$transaction(Object.entries(b).map(([key, v]) => db.setting.upsert({ where: { key }, create: { key, value: String(v) }, update: { value: String(v) } })));
  audit(req.user, 'update', 'settings', JSON.stringify(b)); res.json({ ok: true });
}));

const sel = { id: true, email: true, name: true, role: true, disabled: true, totpEnabled: true, createdAt: true };
adminRouter.get('/staff', SUPER, wrap(async (q, res) => res.json(await db.user.findMany({ select: sel }))));
adminRouter.post('/staff', SUPER, wrap(async (req, res) => {
  const b = parse(z.object({ email: z.string().email().max(200), name: z.string().min(2).max(80), role: z.enum(['FULFILLMENT', 'CONTENT', 'SUPER_ADMIN']), password: z.string().min(12).max(200) }), req.body);
  const u = await db.user.create({ data: { email: b.email.toLowerCase(), name: b.name, role: b.role, passwordHash: await bcrypt.hash(b.password, 12) }, select: sel })
    .catch(() => { throw err(409, 'That email already exists'); });
  audit(req.user, 'create', 'staff', `${u.email} (${u.role})`); res.status(201).json(u);
}));
adminRouter.patch('/staff/:id', SUPER, wrap(async (req, res) => {
  const b = parse(z.object({ disabled: z.boolean().optional(), role: z.enum(['FULFILLMENT', 'CONTENT', 'SUPER_ADMIN']).optional() }), req.body);
  if (req.params.id === req.user.id) throw err(400, 'You cannot change your own account here');
  const u = await db.user.update({ where: { id: req.params.id }, data: b, select: sel }).catch(() => { throw err(404, 'Not found'); });
  if (b.disabled) await db.session.deleteMany({ where: { userId: u.id } }); // kick them out now
  audit(req.user, 'update', 'staff', `${u.email} ${JSON.stringify(b)}`); res.json(u);
}));

adminRouter.get('/stats', SUPER, wrap(async (q, res) => {
  const paid = { status: { notIn: ['CANCELLED', 'RETURNED'] } };
  const [agg, top, low] = await Promise.all([
    db.order.aggregate({ where: paid, _sum: { total: true }, _count: true }),
    db.orderItem.groupBy({ by: ['name'], _sum: { qty: true }, orderBy: { _sum: { qty: 'desc' } }, take: 5 }),
    db.variant.findMany({ where: { stock: { lte: 3 } }, include: { product: { select: { name: true } } }, take: 50 }),
  ]);
  const revenue = agg._sum.total || 0;
  res.json({ revenue, orders: agg._count, aov: agg._count ? Math.round(revenue / agg._count) : 0, top, low });
}));
adminRouter.get('/customers', SUPER, wrap(async (q, res) =>
  res.json(await db.order.groupBy({ by: ['email', 'name'], _sum: { total: true }, _count: true, orderBy: { _sum: { total: 'desc' } }, take: 100 }))));
adminRouter.get('/audit', SUPER, wrap(async (q, res) => res.json(await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }))));
