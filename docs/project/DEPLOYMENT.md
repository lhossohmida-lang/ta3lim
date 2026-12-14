# DEPLOYMENT — النشر

## 1. بيئة التطوير (Windows)
| الأداة | الإصدار | لماذا |
|-------|---------|------|
| Node.js | ≥ 22 (مختبر على 24) | البناء |
| pnpm | ≥ 10 | الحزم |
| Git | أي | — |
| Android Studio (JBR 21 + SDK 36) | — | بناء APK |
| Rust stable + MSVC Build Tools 2022 (C++ workload) + Windows SDK | — | بناء Windows (Tauri) |

```powershell
git clone https://github.com/lhossohmida-lang/ta3lim.git
cd ta3lim
pnpm install
Copy-Item .env.example .env.local   # ثم املأ القيم (انظر ENVIRONMENT_AND_SECRETS.md)
pnpm dev                             # المشغل المحلي: لا يحتاج أي مفتاح
```
الحسابات التجريبية (المشغل المحلي فقط): `admin@demo.local`, `teacher@demo.local`, `student@demo.local`, `free@demo.local` — كلمة السر `demo12345`.

## 2. بيئة الإنتاج
- **Supabase**: المشروع `kxidwjjuqhohlxemxqab` في منظمة «Ta3lim» (eu-west-1؛ منذ 2026-12-14، يحل محل `gyjmfgjkkoilxxwxwjgt` الذي لم يعد متاحاً — D-046). خطة Pro مستحسنة للإنتاج (نسخ احتياطية يومية + PITR اختياري + حدود حجم أكبر).
- **الويب/PWA**: موقع ثابت من `build/` على Cloudflare Pages (مجاني، CDN قريب من الجزائر) أو أي استضافة ثابتة. مع fallback SPA إلى `index.html`.
- **الإصدارات**: Supabase Storage bucket `releases` (عام) — أو GitHub Releases (`RELEASE_TARGET=github`).

## 3. نشر قاعدة البيانات
```powershell
# مرة واحدة: ضع SUPABASE_DB_URL في .env.local (رابط Session Pooler من لوحة Supabase > Connect)
pnpm db:push            # يطبق supabase/migrations/*.sql غير المطبقة، بالترتيب، داخل معاملة لكل ملف
pnpm db:push -- --dry   # يعرض ما سيطبق دون تنفيذ
```
- السكربت يسجل الملفات المطبقة في `public.schema_migrations`.
- لا يطبق `supabase/seed/dev_seed.sql` على الإنتاج أبداً (البيانات التجريبية للتطوير فقط).
- الإعداد الأولي للإنتاج (مرة واحدة): `pnpm db:push` ثم تعيين المدير الأول (`OPERATIONS.md §5`).
- ملاحظة شبكة: مضيف `db.<ref>.supabase.co` يعمل بـ IPv6 فقط؛ استعمل رابط **Session Pooler** (IPv4) إن لم يدعم مزودك IPv6.

### Edge Functions
```powershell
npx supabase login
npx supabase link --project-ref kxidwjjuqhohlxemxqab
npx supabase secrets set OPENROUTER_API_KEY=... FCM_SERVICE_ACCOUNT_JSON=... LIVE_PROVIDER=cloudflare CF_ACCOUNT_ID=... CF_STREAM_TOKEN=... LIVE_WEBHOOK_SECRET=...
npx supabase functions deploy ai-assistant
npx supabase functions deploy push-dispatch
npx supabase functions deploy live-provider --no-verify-jwt   # يستقبل webhook (يتحقق من HMAC بنفسه)
```

### إعدادات لوحة Supabase (مرة واحدة)
1. Auth > Providers: Email (تأكيد البريد مفعل)، Google (Client ID/Secret)، Phone (مزود SMS).
2. Auth > URL Configuration: Site URL = نطاق الويب؛ Redirect URLs: النطاق + `app.t3lime://auth/callback` + `ta3lim://auth/callback` + `http://localhost:5173/**`.
3. Auth > MFA: تفعيل TOTP.
4. Database > Webhooks: `notifications` INSERT ⇐ Edge Function `push-dispatch`.
5. Database > Extensions: `pg_cron`, `pg_trgm` (migration `0001` يحاول تفعيلها).

## 4. نشر الويب
```powershell
pnpm build                      # ينتج build/ (SPA + service worker + manifest)
npx wrangler pages deploy build --project-name ta3lim   # أو أي استضافة ثابتة
```
رؤوس موصى بها (`static/_headers` لـ Cloudflare Pages):
`Content-Security-Policy: default-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.cloudflarestream.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com; media-src 'self' blob: https://*.supabase.co https://*.cloudflarestream.com; img-src 'self' data: blob: https://*.supabase.co; worker-src 'self' blob:; frame-ancestors 'none'`

## 5. بناء APK
```powershell
pnpm android:build          # = pnpm build && npx cap sync android && gradlew assembleRelease
```
- يحتاج `android/keystore.properties` (خارج Git) يشير إلى keystore في `%USERPROFILE%\.ta3lim\keys\`.
- إنشاء keystore مرة واحدة: `pnpm keys:android` (يستدعي `keytool`؛ احفظ كلمة السر في مدير كلمات السر).
- الناتج: `android/app/build/outputs/apk/release/app-release.apk`.
- دون keystore: `pnpm android:debug` ينتج APK تجريبي موقّع بمفتاح debug (للاختبار فقط، لا يقبل تحديثات الإنتاج).

## 6. بناء EXE (Windows)
```powershell
# مرة واحدة: winget install Rustlang.Rustup; winget install Microsoft.VisualStudio.2022.BuildTools (C++ workload)
pnpm keys:tauri             # ينشئ مفتاح توقيع التحديثات (minisign) في %USERPROFILE%\.ta3lim\keys\
pnpm tauri:build            # الناتج: src-tauri/target/release/bundle/nsis/*.exe (+ .sig)
```

## 7. أمر النشر الموحد
```powershell
pnpm release -- --version 1.2.0 --platforms web,android,windows --channel stable --notes "..."
```
الخطوات: فحص Git نظيف ⇐ رفع الإصدار في `package.json`/`tauri.conf.json`/`android/app/build.gradle` ⇐ `pnpm verify` ⇐ البناء ⇐ التوقيع
⇐ حساب SHA-256 والحجم ⇐ الرفع ⇐ كتابة manifests (`android.json`, `windows.json`, `web.json`) ⇐ تسجيل في جدول `releases` ⇐ وسم Git `v1.2.0`.
التفاصيل والتراجع في `AUTO_UPDATES.md`.

## 8. النسخ الاحتياطي والاستعادة
- Supabase: نسخ يومية تلقائية (Pro) — الاستعادة من Dashboard > Database > Backups.
- إضافي أسبوعي: `pnpm db:backup` (يستعمل `pg_dump` عبر `SUPABASE_DB_URL`) ⇐ `backups/YYYY-MM-DD.sql.gz` (خارج Git) + نسخة لتخزين خارجي.
- الملفات: `pnpm storage:backup` ينسخ الحاويات الخاصة (يحتاج service role key).
- **اختبار الاستعادة** (شهرياً): استعادة آخر نسخة إلى مشروع Supabase تجريبي ⇐ `pnpm test:smoke -- --url <staging>` ⇐ تسجيل النتيجة في `OPERATIONS.md`.
