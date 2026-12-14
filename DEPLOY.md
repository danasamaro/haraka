# نشر مجاني بدون سيرفرات تنام

```
المتصفح ──► موقع Netlify رقم 1 (web/: Next.js) ──► موقع Netlify رقم 2 (api/: Function) ──► Neon (Postgres)
```
ما في "سيرفر" ينام دقيقة مثل Render المجاني. الـ API بيشتغل كـ Netlify Function (بيصحى بجزء من الثانية)، وقاعدة Neon المجانية بتصحى بمئات الملّي ثانية بعد 5 دقايق خمول (ما بتتعطّل بالخطة المجانية).
Vercel Hobby ممنوع للاستخدام التجاري حسب شروطهم، لذلك Netlify (المجاني بيسمح بالتجاري). **تأكدي من حدود الخطة المجانية الحالية بنفسك قبل الإطلاق.**

## 1) Neon
أنشئي مشروع، وانسخي **الـ pooled والـ direct** connection strings (شوفي `api/.env.example`).

## 2) جهّزي القاعدة من جهازك (مرة وحدة)
```bash
cd api && cp .env.example .env     # عبّي DATABASE_URL و DIRECT_URL و ADMIN_EMAIL و ADMIN_PASSWORD (12+ حرف)
npm install && npm run keygen      # بيطبع TOTP_KEY و PROXY_SECRET: الصقيهم بـ .env
npx prisma migrate dev --name init # بيعمل api/prisma/migrations: لازم commit
npm run seed:demo                  # أو npm run seed بدون منتجات تجريبية (الأمثلة: مناطق شحن وأسعار، عدّليها)
```
بعد أول نشر، التغييرات اللاحقة على الـ schema: `npx prisma migrate deploy` من جهازك (ضد Neon).

## 3) موقع الـ API (Netlify)
New site from Git > Base directory: `api` (الإعدادات جاهزة بـ `api/netlify.toml`). Environment variables:
`DATABASE_URL` (pooled) · `DIRECT_URL` · `TOTP_KEY` · `PROXY_SECRET` (الاثنين من `npm run keygen`) · `NODE_ENV=production` (هون بس، مش بملف `.env` المحلي) · `SITE_ORIGIN=https://<عنوان موقع المتجر>` · `TRUST_PROXY=1`
تحقق: افتحي `https://<api-site>.netlify.app/healthz` (لازم `{"ok":true}`).

## 4) موقع المتجر (Netlify)
Base directory: `web`. Environment variables:
`API_URL=https://<api-site>.netlify.app` · `PROXY_SECRET` (نفس قيمة الـ API) · `NEXT_PUBLIC_CURRENCY` · `NEXT_PUBLIC_CURRENCY_AFTER`
ثم حطي عنوان هالموقع بـ `SITE_ORIGIN` عند موقع الـ API وأعيدي النشر.

## 5) اختبار بعد أول نشر (لازم)
1. ادخلي `/admin` وفعّلي 2FA (`/admin/security`).
2. ارفعي صورة لمنتج وافتحيها من المتجر.
3. اعملي طلب تجريبي وتتبّعيه.
4. جرّبي 6 محاولات دخول غلط: لازم تنحظر الـ 6، وجهاز ثاني على شبكة ثانية ما ينحظر معاك.

## اللي ما قدرت أتأكد منه أنا (لازم تتحققي عند أول نشر)
- تجميع Netlify للـ Function: `sharp` ومحرك Prisma (`rhel-openssl-3.0.x`) هنا مضبوطين حسب الوثائق لكن ما اختبرت النشر الفعلي. لو فشل البناء، رسالة الخطأ بتحدد الملف الناقص (غالباً بـ `included_files` بـ `api/netlify.toml`).
- مدة الـ Function: 10 ثواني افتراضياً بالخطة المجانية. الطلبات والرفع أقصر بكتير، لكن أول طلب بعد خمول طويل (Function + Neon بيصحوا مع بعض) ممكن ياخد ثانية-ثانيتين.
- حجم الرفع: 4MB للصورة (حد Netlify للطلب حوالي 6MB والملفات الثنائية بتكبر الثلث).
- الصور مخزّنة بقاعدة Neon (الخطة المجانية فيها مساحة محدودة، تأكدي منها). كل صورة عادةً 50–200KB بعد التصغير، والصور اللي ما عاد منتج بيستخدمها بتنحذف تلقائياً.
