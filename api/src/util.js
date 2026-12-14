import { db } from './db.js';
// code = stable machine-readable id the frontend can translate (message stays English for logs/devs)
export const err = (status, message, details, code) => Object.assign(new Error(message), { status, details, code });
export const wrap = f => (req, res, next) => Promise.resolve(f(req, res, next)).catch(next);
export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) throw err(400, 'Invalid input', r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`), 'INVALID_INPUT');
  return r.data;
};
export const audit = (actor, action, entity, detail = '') =>
  db.auditLog.create({ data: { actor: actor?.email ?? String(actor ?? 'system'), action, entity, detail: String(detail).slice(0, 500) } }).catch(() => {});
const json = (v, d) => { try { const x = JSON.parse(v); return x && typeof x === 'object' ? x : d; } catch { return d; } };
/** Category pictures: one setting `catImages` = { [slug]: '/uploads/<id>.webp' }. No schema change needed. */
export async function catImages() { const r = await db.setting.findUnique({ where: { key: 'catImages' } }); try { const m = JSON.parse(r?.value || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } }
export async function settings() {
  const m = Object.fromEntries((await db.setting.findMany()).map(r => [r.key, r.value]));
  return {
    hero: json(m.hero, {}), trust: Array.isArray(json(m.trust, [])) ? json(m.trust, []) : [], font: m.font || 'readex',
    storeName: m.storeName || 'Haraka', storeNameAr: m.storeNameAr || 'حَرَكة', theme: m.theme || 'burgundy', accent: m.accent || '',
    announcement: m.announcement ?? '', announcementAr: m.announcementAr ?? '', whatsapp: m.whatsapp ?? '', currency: m.currency || '$', currencyAfter: m.currencyAfter === 'true',
    freeShipping: +(m.freeShipping ?? 10000), shippingFee: +(m.shippingFee ?? 800), lowStock: +(m.lowStock ?? 3),
  };
}
