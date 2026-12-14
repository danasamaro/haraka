import { Router } from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { db } from './db.js';
import { editOrderItems, lockOrder } from './orderEdit.js';
import { requireAuth, requireRole } from './auth.js';
import { wrap, parse, err, audit, settings, catImages } from './util.js';
import { pruneImages } from './maint.js';
import { makeFull, makeThumb } from './imageProc.js';

export const adminRouter = Router();
adminRouter.use(requireAuth); // every admin route needs a valid session first
const CONTENT = requireRole('CONTENT');        // products, images, coupons (super admin also passes)
const FULFIL = requireRole('FULFILLMENT', 'CONTENT'); // orders: packing staff and the products staff both see and prepare them
const SUPER = requireRole();                   // staff, settings, stats, audit

// ---------- image upload: real content check, re-encoded, random name, stored in Postgres ----------
const mem = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });
adminRouter.post('/upload', CONTENT, (req, res, next) => mem.single('file')(req, res, e => (e ? next(err(400, 'File too large or invalid')) : next())),
  wrap(async (req, res) => {
    if (!req.file) throw err(400, 'No file');
    const t = await fileTypeFromBuffer(req.file.buffer); // checks the bytes, not the extension
    if (!t || !['image/jpeg', 'image/png', 'image/webp'].includes(t.mime)) throw err(400, 'Only JPG, PNG or WebP images');
    const name = crypto.randomUUID() + '.webp';
    const out = await makeFull(req.file.buffer), thumb = await makeThumb(out); // a small copy for product cards and lists (served as <id>-s.webp)
    await db.image.create({ data: { id: name.slice(0, 36), data: out, thumb } });
    audit(req.user, 'upload', 'image', `${name} ${Math.round(req.file.size / 1024)}KB -> ${Math.round(out.length / 1024)}KB (+${Math.round(thumb.length / 1024)}KB thumb)`);
    res.status(201).json({ url: '/uploads/' + name, bytes: out.length });
  }));

// ---------- products ----------
const Var = z.object({ size: z.string().trim().min(1).max(8), color: z.string().min(1).max(40), colorAr: z.string().max(40).default(''), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/), sku: z.string().min(1).max(40), stockWas: z.number().int().min(0).optional(), stock: z.number().int().min(0).max(100000) });
const Prod = z.object({ version: z.number().int().optional(),
  name: z.string().min(1).max(120), nameAr: z.string().max(120).default(''), descriptionAr: z.string().max(5000).default(''), fabricAr: z.string().max(120).default(''), slug: z.string().regex(/^[a-z0-9-]+$/).max(140).optional(), description: z.string().max(5000).default(''),
  categoryId: z.string().uuid(),
  activity: z.enum(['Running', 'Gym', 'Tennis', 'Yoga']), fabric: z.string().max(120).default(''),
  price: z.number().int().min(0), compareAt: z.number().int().min(0).nullable().optional(),
  images: z.array(z.string().regex(/^\/uploads\/[0-9a-f-]{36}\.webp$/)).max(10).default([]),
  published: z.boolean().default(true), publishAt: z.coerce.date().nullable().optional(), variants: z.array(Var).min(1).max(60),
}).superRefine((p, ctx) => { // clear 400 instead of a database error
  const skus = new Set(), combos = new Set();
  p.variants.forEach((v, i) => {
    if (skus.has(v.sku)) ctx.addIssue({ code: 'custom', path: ['variants', i, 'sku'], message: 'Duplicate SKU in this product' });
    const k = v.size + '|' + v.color.toLowerCase();
    if (combos.has(k)) ctx.addIssue({ code: 'custom', path: ['variants', i, 'color'], message: 'Same size and colour twice' });
    skus.add(v.sku); combos.add(k);
  });
});
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100) || 'item';

adminRouter.get('/products', CONTENT, wrap(async (q, res) => res.json(await db.product.findMany({ orderBy: { createdAt: 'desc' }, include: { variants: true } }))));

// ---------- categories and colour palette ----------
const ART = ['tee', 'tank', 'hoodie', 'jacket', 'shorts', 'leggings', 'shoes', 'accessory'];
const Cat = z.object({ name: z.string().trim().min(1).max(60), nameAr: z.string().trim().max(60).default(''), description: z.string().max(1000).default(''), descriptionAr: z.string().max(1000).default(''), art: z.enum(ART).default('tee'),
  sizes: z.string().max(120).default('S,M,L,XL').transform(v => [...new Set(v.split(/[,،\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean))].join(',')).refine(v => v.split(',').length <= 30 && v.split(',').every(x => x.length <= 8), 'Up to 30 sizes, each 8 characters or fewer'),
  sort: z.number().int().min(0).max(999).default(0), active: z.boolean().default(true) });
adminRouter.get('/categories', CONTENT, wrap(async (q, res) => { const [cats, img] = await Promise.all([db.category.findMany({ orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }], include: { _count: { select: { products: true } } } }), catImages()]); res.json(cats.map(c => ({ ...c, image: img[c.slug] || '' }))); }));
adminRouter.put('/categories/:id/image', CONTENT, wrap(async (req, res) => { // set or clear (url = '') the category picture
  const { url } = parse(z.object({ url: z.string().regex(/^(\/uploads\/[0-9a-f-]{36}\.webp)?$/) }), req.body);
  const c = await db.category.findUnique({ where: { id: req.params.id } }); if (!c) throw err(404, 'Not found');
  const m = await catImages(); if (url) m[c.slug] = url; else delete m[c.slug];
  const value = JSON.stringify(m); await db.setting.upsert({ where: { key: 'catImages' }, create: { key: 'catImages', value }, update: { value } });
  audit(req.user, 'update', 'category', `${c.name} picture`); res.json({ image: url });
}));
adminRouter.post('/categories', CONTENT, wrap(async (req, res) => {
  const b = parse(Cat, req.body);
  const c = await db.category.create({ data: { ...b, slug: slugify(b.name) + '-' + crypto.randomBytes(2).toString('hex') } });
  audit(req.user, 'create', 'category', c.name); res.status(201).json(c);
}));
adminRouter.put('/categories/:id', CONTENT, wrap(async (req, res) => {
  const b = parse(Cat, req.body);
  const c = await db.category.update({ where: { id: req.params.id }, data: b }).catch(() => null);
  if (!c) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  await db.product.updateMany({ where: { categoryId: c.id }, data: { type: c.art, category: c.name } }); // keep the copies on products in step
  audit(req.user, 'update', 'category', c.name); res.json(c);
}));
adminRouter.delete('/categories/:id', CONTENT, wrap(async (req, res) => {
  if (await db.product.count({ where: { categoryId: req.params.id } })) throw err(409, 'Category has products', undefined, 'CATEGORY_HAS_PRODUCTS');
  const c = await db.category.delete({ where: { id: req.params.id } }).catch(() => null);
  if (!c) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  audit(req.user, 'delete', 'category', c.name); res.json({ ok: true });
}));

const Col = z.object({ name: z.string().trim().min(1).max(40), nameAr: z.string().trim().max(40).default(''), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/) });
adminRouter.get('/colors', CONTENT, wrap(async (q, res) => res.json(await db.color.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] }))));
adminRouter.post('/colors', CONTENT, wrap(async (req, res) => {
  const b = parse(Col, req.body); // one name is enough: the other falls back to it
  const c = await db.color.create({ data: { name: b.name || b.nameAr, nameAr: b.nameAr || b.name, hex: b.hex.toLowerCase() } });
  audit(req.user, 'create', 'color', c.name); res.status(201).json(c);
}));
adminRouter.put('/colors/:id', CONTENT, wrap(async (req, res) => {
  const b = parse(Col, req.body);
  const c = await db.color.update({ where: { id: req.params.id }, data: { name: b.name, nameAr: b.nameAr || b.name, hex: b.hex.toLowerCase() } }).catch(() => null);
  if (!c) throw err(404, 'Not found', undefined, 'NOT_FOUND'); audit(req.user, 'update', 'color', c.name); res.json(c);
}));
adminRouter.delete('/colors/:id', CONTENT, wrap(async (req, res) => {
  const c = await db.color.delete({ where: { id: req.params.id } }).catch(() => null); // products keep their own copy of the colour
  if (!c) throw err(404, 'Not found', undefined, 'NOT_FOUND'); audit(req.user, 'delete', 'color', c.name); res.json({ ok: true });
}));
const catFields = async id => { // type (placeholder drawing) and the category name are copied from the chosen category
  const c = await db.category.findUnique({ where: { id } });
  if (!c) throw err(400, 'Choose a category', undefined, 'CATEGORY_REQUIRED');
  return { type: c.art, category: c.name };
};
adminRouter.post('/products', CONTENT, wrap(async (req, res) => {
  const { variants, slug, ...d0 } = parse(Prod, req.body);
  const d = { ...d0, ...(await catFields(d0.categoryId)) };
  const p = await db.product.create({ data: { ...d, slug: slug || slugify(d.name) + '-' + crypto.randomBytes(2).toString('hex'), variants: { create: variants.map(({ stockWas, ...v }) => v) } }, include: { variants: true } });
  audit(req.user, 'create', 'product', p.name);
  res.status(201).json(p);
}));
adminRouter.put('/products/:id', CONTENT, wrap(async (req, res) => {
  const { variants, slug, version, ...d0 } = parse(Prod, req.body);
  const d = { ...d0, ...(await catFields(d0.categoryId)) };
  const id = req.params.id;
  const old = await db.product.findUnique({ where: { id } });
  if (!old) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  const taken = await db.variant.findFirst({ where: { sku: { in: variants.map(v => v.sku) }, NOT: { productId: id } }, select: { sku: true } });
  if (taken) throw err(409, `SKU ${taken.sku} belongs to another product`, undefined, 'DUPLICATE');
  await db.$transaction(async tx => {
    // Two staff editing one product: the second save is refused (STALE) instead of silently overwriting the first.
    const ok = await tx.product.updateMany({ where: { id, ...(version != null && { version }) }, data: { version: { increment: 1 } } });
    if (ok.count !== 1) throw err(409, 'Product was changed by someone else', undefined, 'STALE');
    await tx.variant.deleteMany({ where: { productId: id, sku: { notIn: variants.map(v => v.sku) } } });
    for (const { stockWas, ...v } of variants) {
      const ex = await tx.variant.findUnique({ where: { sku: v.sku } });
      if (!ex) { await tx.variant.create({ data: { ...v, productId: id } }); continue; }
      // Stock is saved as a CHANGE (new - what the form showed), so orders placed while the form was open are not wiped out.
      const stock = stockWas != null ? ex.stock + (v.stock - stockWas) : v.stock;
      if (stock < 0) throw err(409, `Stock of ${v.sku} dropped while you were editing`, undefined, 'STOCK_CHANGED');
      await tx.variant.update({ where: { id: ex.id }, data: { size: v.size, color: v.color, colorAr: v.colorAr, hex: v.hex, stock } });
    }
    await tx.product.update({ where: { id }, data: { ...d, ...(slug && { slug }) } });
  });
  audit(req.user, 'update', 'product', old.price !== d.price ? `${old.name}: price ${old.price} -> ${d.price}` : old.name);
  await pruneImages().catch(() => {});
  res.json({ ok: true });
}));
adminRouter.delete('/products/:id', CONTENT, wrap(async (req, res) => {
  const p = await db.product.delete({ where: { id: req.params.id } }).catch(() => null);
  if (!p) throw err(404, 'Not found');
  audit(req.user, 'delete', 'product', p.name);
  await pruneImages().catch(() => {});
  res.json({ ok: true });
}));

// ---------- orders ----------
const STATUS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
adminRouter.get('/orders', FULFIL, wrap(async (req, res) => {
  const q = parse(z.object({ status: z.enum(STATUS).optional(), q: z.string().max(80).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
  const term = q.q?.trim();
  const where = { ...(q.status && { status: q.status }), ...(term && { OR: ['number', 'email', 'name', 'phone'].map(f => ({ [f]: { contains: term, mode: 'insensitive' } })) }) };
  res.json(await db.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * 50, take: 50, include: { items: true } }));
}));

// One order in full, for whoever packs it: every line with its SKU, photo and shade (looked up from the live variant; deleted ones are marked).
adminRouter.get('/orders/:id', FULFIL, wrap(async (req, res) => {
  const o = await db.order.findUnique({ where: { id: req.params.id }, include: { items: true, events: { orderBy: { createdAt: 'asc' } } } });
  if (!o) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  const vs = await db.variant.findMany({ where: { id: { in: o.items.map(i => i.variantId) } }, include: { product: { select: { slug: true, nameAr: true, images: true } } } });
  const m = new Map(vs.map(v => [v.id, v]));
  res.json({ ...o, editable: o.status === 'PENDING', items: o.items.map(i => { const v = m.get(i.variantId); return { ...i, gone: !v, sku: v?.sku ?? '', hex: v?.hex ?? '#BDBDB8', colorAr: v?.colorAr ?? '', nameAr: v?.product.nameAr ?? '', slug: v?.product.slug ?? '', image: v?.product.images[0] ?? null }; }) });
}));

// Catalogue for the order editor (packing staff can reach it; it holds no cost data).
adminRouter.get('/catalog', FULFIL, wrap(async (q, res) => res.json(await db.product.findMany({ where: { published: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, nameAr: true, price: true, images: true, variants: { select: { id: true, size: true, color: true, colorAr: true, hex: true, stock: true, sku: true } } } }))));

// Change an order BEFORE it is confirmed: lines (size / colour / quantity / add / remove) and the delivery details. Stock follows automatically.
adminRouter.put('/orders/:id/edit', FULFIL, wrap(async (req, res) => {
  const b = parse(z.object({ version: z.number().int().optional(), items: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(10) })).min(1).max(30),
    name: z.string().trim().min(1).max(100).optional(), phone: z.string().trim().min(5).max(30).optional(), address: z.string().trim().min(3).max(300).optional(), city: z.string().trim().min(1).max(80).optional() }), req.body);
  const want = new Map(); for (const i of b.items) want.set(i.variantId, (want.get(i.variantId) || 0) + i.qty);
  for (const [k, v] of want) if (v > 10) want.set(k, 10);
  const { items, version, ...contact } = b;
  await editOrderItems(req.params.id, want, { contact, version });
  audit(req.user, 'order_edit', 'order', req.params.id);
  res.json({ ok: true });
}));

adminRouter.patch('/orders/:id/status', FULFIL, wrap(async (req, res) => {
  const { status, note, from } = parse(z.object({ status: z.enum(STATUS), from: z.enum(STATUS).optional(), note: z.string().trim().max(200).default('') }), req.body);
  await db.$transaction(async tx => {
    await lockOrder(tx, req.params.id);
    const o = await tx.order.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!o) throw err(404, 'Not found', undefined, 'NOT_FOUND');
    if (from && o.status !== from) throw err(409, 'Someone else already changed this order', undefined, 'STALE'); // the screen was out of date
    const back = ['CANCELLED', 'RETURNED'];
    if (back.includes(o.status) && status !== o.status) throw err(409, 'A cancelled or returned order cannot be re-opened. Create a new order.', undefined, 'ORDER_CLOSED');
    if (back.includes(status) && !back.includes(o.status)) { // put stock (and the coupon use) back, once
      for (const i of o.items) await tx.variant.updateMany({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
      if (o.couponCode) await tx.coupon.updateMany({ where: { code: o.couponCode, used: { gt: 0 } }, data: { used: { decrement: 1 } } });
    }
    await tx.order.update({ where: { id: o.id }, data: { status, version: { increment: 1 } } });
    if (status !== o.status || note) await tx.orderEvent.create({ data: { orderId: o.id, status, note } }); // the customer's timeline
  });
  audit(req.user, 'order_status', 'order', `${req.params.id} -> ${status}${note ? ' (' + note + ')' : ''}`);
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

// ---------- delivery areas (super admin only) ----------
const Zone = z.object({ name: z.string().min(1).max(60), nameAr: z.string().max(60).default(''), fee: z.number().int().min(0).max(1e7), freeAbove: z.number().int().min(0).max(1e9).nullable().optional(), active: z.boolean().default(true), sort: z.number().int().min(0).max(999).default(0) });
adminRouter.get('/shipping-zones', SUPER, wrap(async (q, res) => res.json(await db.shippingZone.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] }))));
adminRouter.post('/shipping-zones', SUPER, wrap(async (req, res) => {
  const b = parse(Zone, req.body); const z = await db.shippingZone.create({ data: { ...b, freeAbove: b.freeAbove ?? null } });
  audit(req.user, 'create', 'shipping-zone', `${z.name} fee ${z.fee}`); res.status(201).json(z);
}));
adminRouter.put('/shipping-zones/:id', SUPER, wrap(async (req, res) => {
  const b = parse(Zone, req.body); const z = await db.shippingZone.update({ where: { id: req.params.id }, data: { ...b, freeAbove: b.freeAbove ?? null } }).catch(() => null);
  if (!z) throw err(404, 'Not found', undefined, 'NOT_FOUND'); audit(req.user, 'update', 'shipping-zone', `${z.name} fee ${z.fee}`); res.json(z);
}));
adminRouter.delete('/shipping-zones/:id', SUPER, wrap(async (req, res) => {
  const z = await db.shippingZone.delete({ where: { id: req.params.id } }).catch(() => null);
  if (!z) throw err(404, 'Not found', undefined, 'NOT_FOUND'); audit(req.user, 'delete', 'shipping-zone', z.name); res.json({ ok: true }); // old orders keep the area name they were placed with
}));

// ---------- settings, staff, stats, audit (super admin only) ----------
// Digits only, full international number (e.g. 970599123456). Empty = no WhatsApp button in the store.
const Phone = z.string().max(40).default('').transform(v => v.replace(/[\s\-().+]/g, '').replace(/^00/, '')).refine(v => v === '' || /^[1-9]\d{7,14}$/.test(v), 'WhatsApp number must include the country code, e.g. 970599123456');
adminRouter.put('/settings', SUPER, wrap(async (req, res) => {
  const b = parse(z.object({ font: z.string().regex(/^[a-z]{3,12}$/).default('readex'), hero: z.object(Object.fromEntries(['kicker', 'kickerAr', 'a', 'aAr', 'b', 'bAr', 'p', 'pAr'].map(k => [k, z.string().trim().max(k[0] === 'p' ? 300 : 80).default('')]))).default({}), trust: z.array(z.object(Object.fromEntries(['t', 'tAr', 's', 'sAr'].map(k => [k, z.string().trim().max(80).default('')])))).max(4).default([]), storeName: z.string().trim().min(1).max(40).default('Haraka'), storeNameAr: z.string().trim().min(1).max(40).default('حَرَكة'), theme: z.string().regex(/^[a-z]{3,12}$/).default('burgundy'), accent: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(''), currency: z.string().trim().min(1).max(6).default('$'), currencyAfter: z.boolean().default(false), whatsapp: Phone, announcement: z.string().max(200), announcementAr: z.string().max(200).default(''), freeShipping: z.number().int().min(0), shippingFee: z.number().int().min(0), lowStock: z.number().int().min(0).max(1000).default(3) }), req.body);
  await db.$transaction(Object.entries(b).map(([key, v]) => db.setting.upsert({ where: { key }, create: { key, value: typeof v === 'object' ? JSON.stringify(v) : String(v) }, update: { value: typeof v === 'object' ? JSON.stringify(v) : String(v) } })));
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
    db.variant.findMany({ where: { stock: { lte: (await settings()).lowStock } }, include: { product: { select: { name: true } } }, take: 50 }),
  ]);
  const since = new Date(Date.now() - 6 * 864e5); since.setHours(0, 0, 0, 0);
  const recent = await db.order.findMany({ where: { ...paid, createdAt: { gte: since } }, select: { createdAt: true, total: true } });
  const byDay = {};
  for (const o of recent) { const d = o.createdAt.toISOString().slice(0, 10); byDay[d] = (byDay[d] || 0) + o.total; }
  const newOrders = await db.order.count({ where: { status: 'PENDING' } });
  const revenue = agg._sum.total || 0;
  res.json({ revenue, orders: agg._count, aov: agg._count ? Math.round(revenue / agg._count) : 0, top, low, byDay, newOrders });
}));
adminRouter.get('/customers', SUPER, wrap(async (q, res) => { // buyers grouped by email; cancelled/returned orders do not count
  const live = { status: { notIn: ['CANCELLED', 'RETURNED'] } };
  const g = await db.order.groupBy({ by: ['email'], where: live, _sum: { total: true }, _count: true, _max: { createdAt: true }, orderBy: { _sum: { total: 'desc' } }, take: 200 });
  const latest = await db.order.findMany({ where: { email: { in: g.map(x => x.email) } }, distinct: ['email'], orderBy: { createdAt: 'desc' }, select: { email: true, name: true, phone: true, city: true } });
  const info = new Map(latest.map(l => [l.email, l]));
  res.json(g.map(x => ({ email: x.email, name: info.get(x.email)?.name ?? '', phone: info.get(x.email)?.phone ?? '', city: info.get(x.email)?.city ?? '', orders: x._count, total: x._sum.total ?? 0, last: x._max.createdAt })));
}));
adminRouter.get('/audit', SUPER, wrap(async (q, res) => res.json(await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }))));
