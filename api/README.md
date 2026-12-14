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

## ما تغيّر عن النسخة الأولى
- `schema.prisma`: الـ enums كانت بسطر واحد (غير صالحة) وانصلحت. أُضيف `totpLastStep` و`nameAr/descriptionAr/fabricAr/colorAr` وفهارس للجلسات. لا يوجد `migrations/` قديم، فابدئي بـ `npx prisma migrate dev --name init`.
- `TOTP_KEY` إجباري (السيرفر ما بيشتغل بدونه). `TRUST_PROXY` جديد.
- 2FA: `POST /auth/2fa/setup` بدّه `{password}`، و`POST /auth/2fa/disable` بدّه `{password, code}`، و`POST /auth/password` لتغيير كلمة السر.
- `POST /orders/track {number, email}` لتتبع الطلب. رقم الهاتف صار إلزامي بالطلب.
- أرقام الطلبات صارت `HK` + 8 خانات. الأخطاء بترجع `code` ثابت (مثل `OUT_OF_STOCK`) والواجهة بتترجمه.
- `GET /healthz` للـ health check. SKU/slug مكرر = 409. الطلب الملغي/المرتجع ما بينفتح من جديد (والمخزون والكوبون بيرجعوا مرة وحدة).

## نسخة serverless (Netlify Functions)
- `src/app.js` = تطبيق Express بدون listen ولا مؤقّتات. `src/server.js` للتشغيل العادي، و`netlify/functions/api.mjs` لـ Netlify.
- Rate limit بقاعدة البيانات (جدول `RateLimit`)، والصور بجدول `Image`، وتنظيف الجلسات القديمة بيصير عند تسجيل الدخول بدل `setInterval`.
- `bcrypt` استُبدل بـ `bcryptjs` (جافاسكربت صرف، بدون ملفات أصلية).
- `PROXY_SECRET`: الـ API بيصدّق IP الزائر من هيدر الـ proxy بس إذا طابق السر. غير هيك بيستخدم `req.ip`.
- `UPLOAD_DIR` انحذف. حد الصورة 4MB.

## الشحن حسب المنطقة
- جدول `ShippingZone` + عمود `Order.zone`. `GET /api/shipping-zones` (عام)، و`/api/admin/shipping-zones` (CRUD للمدير العام).
- `POST /orders` بيقبل `zoneId`. إذا في مناطق فعّالة وما انبعت `zoneId` صحيح: `400 ZONE_REQUIRED`.

## الطلبات: المسار والتتبع
- جدول `OrderEvent` (الحالة + ملاحظة + وقت) بيتعبّى عند إنشاء الطلب وعند كل تغيير حالة أو ملاحظة. `PATCH /admin/orders/:id/status` بيقبل `{status, note?}`.
- `POST /orders/track {number,email}` و`POST /orders/lookup {orders:[{number,email}]}` (حتى 20): بيرجعوا الطلب بدون العنوان والهاتف والإيميل. الأزواج الغلط بتنحذف من النتيجة بصمت.
- `POST /cart/resolve {items}` لفتح حقيبة مشاركة (قطع منشورة وبالمخزون بس).
- إعدادات `currency` و`currencyAfter`. الحد العام 300 طلب/دقيقة لكل IP (الحدود الأشد بالقاعدة للدخول والطلبات والتتبع).
