# متجر الباشمبرمج — متجر أكواد الألعاب

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## النشر على Vercel

المشروع يحتوي على `api/index.ts` و`vercel.json` ويعمل كواجهة Vite ثابتة مع Express Serverless API. بعد ربط المستودع في Vercel، اترك أوامر البناء الموجودة في `vercel.json` كما هي، ثم أضف متغيرات `.env.example` من لوحة Vercel. يلزم وجود قاعدة MySQL متوافقة مع Drizzle، وبيانات `MANUS_API_URL` و`MANUS_API_KEY` للوصول إلى التخزين الخاص الذي يحتوي ملف اللعبة.

لا ترفع ملف APK أو أي مفتاح سري إلى GitHub. ملف `minecraft-26-70.apk` الحالي محفوظ في التخزين الخاص للمشروع، ويُعاد إصدار رابط تنزيل مؤقت بعد قبول كود الشراء. عند نقل الموقع إلى Vercel يجب استخدام نفس قاعدة البيانات وبيانات التخزين إذا أردت الاحتفاظ بالأكواد والملف المرفوع الحاليين.

لوحة الإدارة غير مرتبطة من واجهة المتجر ومخفية عن روابطه، وتفتح مباشرة على `/dash` لمن يعرف المسار. لا توجد مصادقة على مسارات الإدارة؛ لذلك يستطيع أي شخص يعرف الرابط إدارة أكواد الشراء ورفع أو استبدال ملف APK.
