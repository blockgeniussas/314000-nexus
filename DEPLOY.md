# نشر "314000 Nexus" على رابط حقيقي دائم

الموقع **ثابت بالكامل** (Static) — كل شيء داخل مجلد `dist`، وتم ضبط المسارات على `base: './'`
في `vite.config.js`، لذا يعمل على أي استضافة (جذر أو مسار فرعي) بدون أي إعدادات إضافية.

## الخيار 1 — Netlify (الأسهل، بدون أي أوامر)
1. أنشئ حساباً مجانياً على https://app.netlify.com
2. اسحب مجلد `dist` كاملاً وأفلته في صفحة https://app.netlify.com/drop
3. ستحصل فوراً على رابط دائم مثل `https://اسمك.netlify.app`
4. (اختياري) غيّر اسم الموقع من Settings → Site name

> ملاحظة: الحزمة الجاهزة `314000-nexus-deploy.zip` تحتوي محتوى `dist`؛ فُكّ الضغط ثم اسحب المجلد الناتج.

## الخيار 2 — Vercel (مجاني)
```bash
npm i -g vercel
vercel login
vercel --prod
```
اختر `dist` كمجلد الإخراج → رابط دائم `https://اسمك.vercel.app`.

## الخيار 3 — Cloudflare Pages (مجاني وسريع)
1. https://pages.cloudflare.com → Create a project → Direct Upload
2. ارفع محتوى مجلد `dist` → رابط دائم `https://اسمك.pages.dev`.

## الخيار 4 — GitHub Pages (مجاني)
```bash
git init
git add -A
git commit -m "deploy"
git branch -M main
git remote add origin https://github.com/اسمك/اسم-المستودع.git
git push -u origin main
```
ثم من Settings → Pages → Source: `main` branch + `/docs` أو استخدم GitHub Actions.
الرابط: `https://اسمك.github.io/اسم-المستودع/`

## ملاحظات مهمة قبل الربط داخل Pi App Studio على `314000.pi`
- `Pi.init({ version: "2.0", sandbox: true })` مناسب للاختبار داخل Pi App Studio.
- عند الإطلاق الفعلي غيّر `sandbox: true` إلى `sandbox: false` في `index.html`.
- مدفوعات Pi الحقيقية تحتاج خادماً خلفياً (Server) لمعالجة `createPayment` والموافقة/الاكتمال.
