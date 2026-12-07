# 314000 Nexus

لعبة مطابقة (Match-3) استراتيجية مدمجة مع نظام Pi البيئي، مصممة للعمل على الدومين `314000.pi`.

> **1 Pi = 314,159 قيمة** · أصغر دفعة مسموحة = `0.0000001 Pi` وفق معيار 314,159.

## المميزات
- مطابقة 3+ مع قطع خاصة (تفجير صف/عمود + قنبلة 3×3) وسلاسل Combo.
- متجر مصغّر بمدفوعات Pi دقيقة عبر `window.Pi.createPayment`.
- توثيق حساب Pi الموثّق (KYC) فقط عبر `window.Pi.authenticate(['username','payments'])` — بدون أي مفاتيح خاصة.
- وضع محاكاة آمن تلقائي خارج متصفح Pi.
- مؤثرات صوتية برمجية كاملة (Web Audio API) + مؤثرات بصرية.
- 5 لغات (EN/AR/FR/ZH/ES) مع دعم RTL.

## التشغيل محلياً
```bash
npm install
npm run dev
```

## البناء
```bash
npm run build   # ينتج مجلد dist
npm run preview # معاينة البناء
```

## النشر (GitHub Pages)
النشر تلقائي عبر GitHub Actions: كل `git push` على فرع `main` يبني الموقع وينشره.

1. أنشئ مستودعاً على GitHub.
2. اربطه وادفع الكود:
   ```bash
   git remote add origin https://github.com/USERNAME/REPO.git
   git push -u origin main
   ```
3. من إعدادات المستودع: **Settings → Pages → Source → GitHub Actions**.
4. سيظهر الرابط الدائم: `https://USERNAME.github.io/REPO/`

## ملاحظة أمنية
يُمنع منعاً باتاً إدخال Passphrase أو Private Keys. الدخول يعتمد فقط على حساب Pi الموثّق.
