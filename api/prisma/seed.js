import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
if (!email || !pw || pw.length < 12) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env'); process.exit(1); }
await db.user.upsert({ where: { email: email.toLowerCase() }, update: {}, create: { email: email.toLowerCase(), name: 'Owner', role: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(pw, 12) } });
for (const [key, value] of [['announcement', 'Free shipping on orders over $100'], ['freeShipping', '10000'], ['shippingFee', '800']])
  await db.setting.upsert({ where: { key }, update: {}, create: { key, value } });
await db.coupon.upsert({ where: { code: 'WELCOME10' }, update: {}, create: { code: 'WELCOME10', kind: 'PERCENT', value: 10 } });
console.log('Seeded. Sign in, then turn on 2FA straight away.');
await db.$disconnect();
