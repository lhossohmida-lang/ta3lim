# AUTO UPDATES — نظام التحديث التلقائي

الهدف: تعدّل الكود ⇐ `pnpm release` ⇐ يصل التحديث لكل المستخدمين دون إرسال ملفات يدوياً.

## 1. الإصدارات (Versioning)
- SemVer `MAJOR.MINOR.PATCH` موحد لكل المنصات (المصدر: `package.json`).
- Android `versionCode = MAJOR*10000 + MINOR*100 + PATCH` (يزيد دائماً). التراجع ⇐ إصدار جديد بـ PATCH أعلى من الكود القديم.
- القنوات: `stable` (الافتراضي)، `beta` (للاختبار على أجهزة محددة من الإعدادات).

## 2. مستودع الإصدارات
Supabase Storage bucket `releases` (قراءة عامة، كتابة service role فقط):
```
releases/
  stable/
    android.json          ← manifest Android
    windows.json          ← manifest Tauri (صيغة updater الرسمية)
    web.json              ← معلومات إصدار الويب (للعرض/الإجبار)
    android/ta3lim-1.2.0.apk
    windows/Ta3lim_1.2.0_x64-setup.exe  (+ .sig)
  beta/ ...
```
كل نشر يُسجل أيضاً في جدول `releases` (سجل الإصدارات + التراجع + `is_active`).

### `android.json`
```json
{
  "version": "1.2.0", "versionCode": 10200, "minSupportedVersionCode": 10000,
  "url": "https://<project>.supabase.co/storage/v1/object/public/releases/stable/android/ta3lim-1.2.0.apk",
  "sha256": "<hex>", "size": 18234567,
  "signerSha256": "<SHA-256 of signing certificate, uppercase hex with colons>",
  "notes": "…", "publishedAt": "2026-11-29T10:00:00Z", "mandatory": false
}
```

### `windows.json` (صيغة Tauri updater)
```json
{ "version": "1.2.0", "notes": "…", "pub_date": "2026-11-29T10:00:00Z",
  "platforms": { "windows-x86_64": { "signature": "<content of .sig>", "url": "https://…/Ta3lim_1.2.0_x64-setup.exe" } } }
```

## 3. Windows (Tauri 2)
- `tauri-plugin-updater` مع `pubkey` (المفتاح العام minisign) في `tauri.conf.json` و`endpoints` ⇐ `windows.json`.
- التدفق في `src/lib/platform/updater.ts`: فحص عند البدء وكل 6 ساعات ⇐ `check()` ⇐ تنزيل في الخلفية مع تقدم ⇐ إشعار «تحديث جاهز» ⇐ `install()` ⇐ `relaunch()`.
- التوقيع: التحديث يُرفض تلقائياً إن لم يطابق التوقيع المفتاح العام (حماية الإمداد).
- الفشل: يُسجل الخطأ، يُعاد المحاولة لاحقاً، التطبيق الحالي يبقى سليماً (NSIS يثبت فوقه فقط عند النجاح).
- سجل الإصدارات: شاشة `/settings/about` تعرض `notes` من جدول `releases`.
- التراجع: `pnpm rollback -- --platform windows --to 1.1.0` يعيد نشر بناء 1.1.0 **بإصدار أعلى** (`1.2.1`) أو يُفعّل `allowDowngrades` عبر manifest يحمل الإصدار الأقدم مع مقارن مخصص (`version_comparator` في Rust يقبل الإصدار المعلم `rollback: true`).

## 4. Android (خارج Google Play)
Plugin أصلي `AppUpdater` (Java) + منطق TS في `src/lib/platform/updater.ts`:
1. **فحص**: جلب `android.json` (دون كاش) ⇐ مقارنة `versionCode` مع `App.getInfo().build`.
2. **عرض**: الحجم (`size`)، الملاحظات، زر «تحديث».
3. **تنزيل**: إلى `getExternalFilesDir("updates")` (مساحة التطبيق) مع **استئناف** بطلبات `Range` إن وُجد ملف جزئي؛ تقدم عبر أحداث.
4. **تحقق السلامة**: SHA-256 للملف = `sha256` في manifest، وإلا يُحذف ويُرفض.
5. **تحقق التوقيع**: `PackageManager.getPackageArchiveInfo(apk, GET_SIGNING_CERTIFICATES)` ⇐ بصمة الشهادة يجب أن تطابق شهادة التطبيق المثبت **و** `signerSha256`. (Android نفسه يرفض أيضاً التحديث بتوقيع مختلف.)
6. **الإذن**: إن `canRequestPackageInstalls() == false` ⇐ شرح ⇐ فتح `ACTION_MANAGE_UNKNOWN_APP_SOURCES` لحزمتنا ⇐ الاستئناف عند العودة.
7. **التثبيت**: `Intent.ACTION_VIEW` مع `FileProvider` URI و`FLAG_GRANT_READ_URI_PERMISSION` ⇐ واجهة تثبيت Android الرسمية.
8. **الرفض**: إن ألغى المستخدم ⇐ يبقى الملف المحقق، تذكير لطيف لاحقاً؛ إصدار `mandatory` أو أقل من `minSupportedVersionCode` ⇐ شاشة تمنع الاستعمال حتى التحديث (مع بقاء الوصول للتحميلات دون اتصال).
9. **البيانات**: نفس التوقيع + `versionCode` أعلى ⇐ Android يحافظ على بيانات التطبيق (IndexedDB، الجلسة، التحميلات).
لا تثبيت صامت ولا تجاوز لحماية Android.

## 5. PWA / Web
- `src/service-worker.ts` يستعمل `version` من `$service-worker`: كاش `app-<version>` للأصول المبنية + كاش `runtime` للخطوط والصور.
- `install`: تخزين الأصول مسبقاً، عدا وسائط العرض التجريبي `/demo/` وأيقونات التثبيت `/icons/` (يجلبها المتصفح بنفسه، وكل إصدار يعيد تنزيل القائمة كلها، D-051). `activate`: حذف كاشات `app-*` القديمة **فقط** (لا يلمس IndexedDB ولا كاش `downloads`).
- العميل (`components/UpdatePrompt.svelte`): عند وجود SW في حالة `waiting` ⇐ شريط «إصدار جديد متاح — تحديث» ⇐ `postMessage({type:'SKIP_WAITING'})` ⇐ إعادة التحميل عند `controllerchange`.
- فحص التحديث عند العودة للتطبيق وكل ساعة (`registration.update()`).
- `web.json` يحمل `minVersion` ⇐ إن كان الإصدار الحالي أقدم يُفرض التحديث.

## 6. أمر النشر الموحد (`scripts/release.mjs`)
```
pnpm release -- --version 1.2.0 --platforms web,android,windows --channel stable --notes-file notes.md [--dry]
```
1. التحقق: شجرة Git نظيفة، الفرع `main`، الإصدار أكبر من الحالي.
2. تحديث الإصدار في `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `android/app/build.gradle`.
3. `pnpm verify`.
4. البناء: `pnpm build` (بمشغل Supabase) ⇐ فحص الأسرار + `check-bundle --production` (لا PGlite ولا بيانات تجريبية، JS أولي ≤ 250KB gzip) ⇐ `cap sync` + `gradlew assembleRelease` ⇐ `tauri build` (حسب المنصات المختارة والأدوات المتاحة).
5. التوقيع: Android عبر keystore (Gradle)، Windows عبر `TAURI_SIGNING_PRIVATE_KEY` (يولد `.sig`).
6. حساب SHA-256 والحجم + استخراج بصمة شهادة APK (`apksigner verify --print-certs`).
7. الرفع إلى `releases/<channel>/…` (أو GitHub Releases).
8. كتابة manifests وتسجيل صف في `releases` (يتطلب `SUPABASE_SERVICE_ROLE_KEY` في `.env.local`).
9. نشر الويب (`RELEASE_WEB_DEPLOY_CMD`).
10. commit + وسم `v1.2.0`.
`--dry` يبني ويحسب دون رفع.

## 7. التراجع عن إصدار معطوب (`scripts/rollback.mjs`)
```
pnpm rollback -- --platform android|windows|web --channel stable --to 1.1.0
```
- يقرأ صف الإصدار القديم من `releases`، يعيد كتابة manifest ليشير إليه، ويعلم المعطوب `is_active=false`.
- Android: لأن Android لا يقبل `versionCode` أقل، يجب **إعادة بناء الكود القديم** بإصدار جديد (`git checkout v1.1.0` ⇐ `pnpm release -- --version 1.2.1`). السكربت يطبع هذه الخطوات ويوقف الإصدار المعطوب فوراً (manifest يشير إلى آخر سليم ⇐ لا أحد جديد يحصل على المعطوب).
- Web: إعادة نشر مجلد البناء القديم (محفوظ في `releases/<channel>/web/<version>.zip`).

## 8. الاختبار
- `tests/unit/version.test.ts`: مقارنة الإصدارات وحساب `versionCode`.
- `tests/unit/manifest.test.ts`: إنشاء/التحقق من manifests.
- يدوي: تثبيت 1.0.0 ⇐ نشر 1.0.1 (قناة beta) ⇐ التحقق من الوصول، التحقق من الرفض عند تعديل بايت واحد في APK (sha256 mismatch).
