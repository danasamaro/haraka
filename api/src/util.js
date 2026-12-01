import { db } from './db.js';
export const err = (status, message, details) => Object.assign(new Error(message), { status, details });
export const wrap = f => (req, res, next) => Promise.resolve(f(req, res, next)).catch(next);
export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) throw err(400, 'Invalid input', r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`));
  return r.data;
};
export const audit = (actor, action, entity, detail = '') =>
  db.auditLog.create({ data: { actor: actor?.email ?? String(actor ?? 'system'), action, entity, detail: String(detail).slice(0, 500) } }).catch(() => {});
export async function settings() {
  const m = Object.fromEntries((await db.setting.findMany()).map(r => [r.key, r.value]));
  return { announcement: m.announcement ?? '', freeShipping: +(m.freeShipping ?? 10000), shippingFee: +(m.shippingFee ?? 800) };
}
