# Haraka API

Express + Prisma + PostgreSQL (Supabase or Neon work well).

## تشغيل محلي
1. `cp .env.example .env` وعبّي DATABASE_URL و ADMIN_EMAIL و ADMIN_PASSWORD (12 حرف أو أكثر)
2. `npm install`
3. `npx prisma migrate dev --name init`
4. `npm run seed`  (بينشئ أول مدير + الإعدادات + كوبون WELCOME10)
5. `npm run dev`  (http://localhost:4000)

## النشر
- الـ API على Render / Railway / Fly (مش على Netlify، لأنه سيرفر شغال دايماً).
- الواجهة على Netlify، وانسخي `netlify.toml.example` لمشروع الواجهة بعد ما تحطي رابط الـ API.
  هيك /api و /uploads بيصيروا على نفس موقعك، وكوكيز SameSite=Strict بتشتغل.
- الصور: الملفات بتنحفظ في `UPLOAD_DIR`. على الاستضافات المجانية القرص بينمسح، فاستبدلي `fs.writeFile` في admin.js بـ Supabase Storage أو S3.

## مقابل قائمة الأمان
| البند | وين |
|---|---|
| صلاحيات بالـ Backend | `requireAuth` + `requireRole` على كل مسار /api/admin |
| كلمات السر | bcrypt cost 12 (auth.js, admin.js, seed.js) |
| HTTPS + HSTS | server.js |
| كوكيز آمنة، تجديد الجلسة، إبطالها عند الخروج | auth.js (HttpOnly, Secure, SameSite=Strict، 30 دقيقة، التوكن بينحفظ مشفّر SHA-256) |
| Rate limit وقفل الحساب | 5 محاولات / 15 دقيقة + قفل مؤقت + رسالة خطأ موحدة |
| 2FA (TOTP) | `/api/auth/2fa/setup` و `/enable` |
| SQL Injection | Prisma (استعلامات مُهيأة) |
| Validation | zod على كل مدخل |
| CSRF | SameSite + هيدر `X-Requested-With: haraka` + فحص Origin (واجهتك لازم تبعت الهيدر) |
| رفع الصور | فحص محتوى الملف، 5MB، إعادة ترميز WebP، اسم UUID |
| رسائل الأخطاء | بدون Stack Trace |
| Audit Log | جدول AuditLog + `/api/admin/audit` |
| أدوار | SUPER_ADMIN / FULFILLMENT / CONTENT |

مهم: الأسعار والخصومات والمخزون بتنحسب كلها في السيرفر (`POST /api/orders`)، والمتصفح بيبعت بس معرّفات القطع والكميات.
وصف المنتج بينحفظ كنص عادي، فالواجهة لازم تعرضه كنص (ما تستخدمي innerHTML).
