import { db } from './db.js';
import { catImages } from './util.js';
// No background timers in serverless: occasionally tidy up while handling a login.
export async function maybeSweep() {
  if (Math.random() > 0.02) return;
  const now = new Date().toISOString();
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
  await db.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < ${now}::timestamp`.catch(() => {});
}
// Images no product points to any more (older than 1 hour, so a fresh upload not yet saved is safe).
export async function pruneImages() {
  const used = new Set([...(await db.product.findMany({ select: { images: true } })).flatMap(p => p.images), ...Object.values(await catImages())].map(u => u.slice(9, 45))); // product photos and category pictures are in use
  const old = await db.image.findMany({ where: { createdAt: { lt: new Date(Date.now() - 3600e3) } }, select: { id: true } });
  const dead = old.map(i => i.id).filter(id => !used.has(id));
  if (dead.length) await db.image.deleteMany({ where: { id: { in: dead } } });
}
