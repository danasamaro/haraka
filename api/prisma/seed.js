import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
if (!email || !pw || pw.length < 12) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env'); process.exit(1); }
await db.user.upsert({ where: { email: email.toLowerCase() }, update: {}, create: { email: email.toLowerCase(), name: 'Owner', role: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(pw, 12) } });
for (const [key, value] of [['announcement', ''], ['announcementAr', ''], ['freeShipping', '10000'], ['shippingFee', '800'], ['lowStock', '3']])
  await db.setting.upsert({ where: { key }, update: {}, create: { key, value } });

// Starter categories and colour palette (only when empty), then link any old product to the category matching its drawing type.
const CL = 'S,M,L,XL', SH = '36,37,38,39,40,41,42,43,44,45', ONE = 'ONE';
if ((await db.category.count()) === 0) await db.category.createMany({ data: [
  ['tee', 'T-shirts', 'تيشيرتات', CL], ['tank', 'Tanks', 'تانكات', CL], ['hoodie', 'Hoodies', 'هوديات', CL], ['jacket', 'Jackets', 'جاكيتات', CL],
  ['shorts', 'Shorts', 'شورتات', CL], ['leggings', 'Leggings', 'ليقنز', CL], ['shoes', 'Shoes', 'أحذية', SH], ['accessory', 'Accessories', 'إكسسوارات', ONE],
].map(([art, name, nameAr, sizes], i) => ({ art, name, nameAr, sizes, slug: art, sort: i })) });
if ((await db.color.count()) === 0) await db.color.createMany({ data: [
  ['Black', 'أسود', '#111111'], ['White', 'أبيض', '#F5F5F2'], ['Grey', 'رمادي', '#8E8E8A'], ['Charcoal', 'فحمي', '#2B2B2B'], ['Stone', 'رمادي حجري', '#BDBDB8'], ['Sand', 'رملي', '#D8C9B0'], ['Beige', 'بيج', '#E3D5BC'],
  ['Brown', 'بني', '#6B4A33'], ['Navy', 'كحلي', '#1F2D4A'], ['Blue', 'أزرق', '#2F6FD0'], ['Sky', 'سماوي', '#8EC5E8'], ['Emerald', 'زمردي', '#1F4D3A'], ['Green', 'أخضر', '#2E8B57'], ['Sage', 'زيتي فاتح', '#8A9A86'],
  ['Olive', 'زيتي', '#6B6B2F'], ['Red', 'أحمر', '#C62828'], ['Burgundy', 'عنابي', '#6D1F2E'], ['Pink', 'وردي', '#E8A0B4'], ['Purple', 'بنفسجي', '#6A3FA0'], ['Orange', 'برتقالي', '#E8832A'], ['Yellow', 'أصفر', '#E8C72A'],
].map(([name, nameAr, hex], i) => ({ name, nameAr, hex, sort: i })) });
for (const c of await db.category.findMany()) await db.product.updateMany({ where: { categoryId: null, type: c.art }, data: { categoryId: c.id, category: c.name } });

console.log('Seeded. Sign in, then turn on 2FA straight away.');
await db.$disconnect();
