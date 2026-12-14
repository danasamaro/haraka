// Removes the trial data that older versions of the seed created: the 12 demo products, the example delivery areas
// and the WELCOME10 coupon. Real data is never touched: a product is "demo" only if ALL its variants have the seed SKUs (HK01-S, HK02-M ...).
// A demo product that already has orders is hidden instead of deleted, so order history stays intact.
// Preview:  npm run demo:clear          Apply:  npm run demo:clear -- --yes
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient(), apply = process.argv.includes('--yes');
const EXAMPLE_ZONES = ['West Bank', 'Jerusalem', 'Inside 48 areas'];

const products = (await db.product.findMany({ include: { variants: true } })).filter(p => p.variants.length && p.variants.every(v => /^HK\d{2}-/.test(v.sku ?? '')));
const todo = { remove: [], hide: [] };
for (const p of products) {
  const used = await db.orderItem.count({ where: { variantId: { in: p.variants.map(v => v.id) } } });
  (used ? todo.hide : todo.remove).push(p);
}
const zones = (await db.shippingZone.findMany()).filter(z => EXAMPLE_ZONES.includes(z.name));
const coupon = await db.coupon.findUnique({ where: { code: 'WELCOME10' } });

console.log(`Demo products to delete: ${todo.remove.length}${todo.remove.length ? ' (' + todo.remove.map(p => p.name).join(', ') + ')' : ''}`);
console.log(`Demo products with orders (will be hidden, not deleted): ${todo.hide.length}`);
console.log(`Example delivery areas: ${zones.length}   Coupon WELCOME10: ${coupon ? 'found' : 'none'}`);
if (!apply) { console.log('\nNothing changed. Run again with:  npm run demo:clear -- --yes'); await db.$disconnect(); process.exit(0); }

if (todo.remove.length) await db.product.deleteMany({ where: { id: { in: todo.remove.map(p => p.id) } } });
if (todo.hide.length) await db.product.updateMany({ where: { id: { in: todo.hide.map(p => p.id) } }, data: { published: false } });
if (zones.length) await db.shippingZone.deleteMany({ where: { id: { in: zones.map(z => z.id) } } });
if (coupon) await db.coupon.delete({ where: { code: 'WELCOME10' } }).catch(() => console.log('WELCOME10 has been used: deactivate it in the admin instead.'));
console.log('Done.');
await db.$disconnect();
