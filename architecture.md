
## APK delivery

ملفات APK المدفوعة تُحفظ تحت `private/game-apk/<random>.apk` في تخزين الكائنات. لوحة الإدارة تطلب presigned PUT ثم تسجل `objectKey` وبيانات الملف في `game_assets`. عند الشراء يطلب الخادم presigned GET لمدة 300 ثانية، ثم يستهلك كود الشراء ذريًا ويرسل الرابط المؤقت للعميل. لا يتم وضع APK داخل Git أو داخل الحزمة الأمامية، ولا يتم كشف مسار `private/` في HTML.
