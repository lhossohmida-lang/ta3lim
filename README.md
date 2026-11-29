# تعلّم — Ta3lim

منصة تعليمية عربية (RTL) للسوق الجزائري: دروس فيديو وملفات، QCM وامتحانات ورقية بتصحيح الأستاذ، آجال، بث مباشر ودردشة،
ألعاب تنافسية، بنك امتحانات BAC/BEM، ذكاء اصطناعي للمدير والأستاذ — على **الويب، PWA (iPhone/iPad)، Android، Android TV وWindows**
بكود واحد وقاعدة بيانات واحدة (Supabase).

## تشغيل سريع (دون أي مفتاح)

```powershell
pnpm install
pnpm dev
```

افتح http://localhost:5173 — يعمل «المشغل المحلي» (Postgres داخل المتصفح عبر PGlite بنفس ملفات `supabase/migrations`).
حسابات التجربة (كلمة السر `demo12345`): `student@demo.local` · `free@demo.local` · `teacher@demo.local` · `admin@demo.local` (رمز التحقق بخطوتين: `123456`).
وضع التلفاز للتجربة: أضف `?tv=1` إلى الرابط (و`?tv=0` للإلغاء).

## الأوامر

| المهمة | الأمر |
|--------|-------|
| فحص الأنواع + lint + اختبارات الوحدة وقاعدة البيانات | `pnpm verify` |
| اختبارات الواجهات (Playwright + Chrome المثبت) | `pnpm test:e2e` |
| بناء الويب/PWA | `pnpm build` |
| فحص حزمة الإنتاج (دون PGlite/بيانات تجريبية، ميزانية JS) | `PUBLIC_BACKEND=supabase pnpm build` ثم `pnpm check:bundle --production` |
| تطبيق migrations على Supabase | `pnpm db:push` (يتطلب `SUPABASE_DB_URL` في `.env.local`) |
| APK تجريبي / إنتاجي | `pnpm android:debug` / `pnpm keys:android` ثم `pnpm android:build` |
| Windows | `pnpm keys:tauri` ثم `pnpm tauri:build` (يتطلب Rust + MSVC) |
| نشر إصدار موحد | `pnpm release -- --version 1.0.1 --platforms web,android` |
| التراجع عن إصدار | `pnpm rollback -- --platform android --to 1.0.0` |

## التوثيق

كل شيء في [`docs/project/`](docs/project/README.md): المتطلبات، المعمارية، قاعدة البيانات، الأمان، المنصات، النشر، التحديثات التلقائية، الأسرار، التشغيل، القرارات، والحالة الحالية ([`PROGRESS.md`](docs/project/PROGRESS.md)).
تعليمات العمل الدائمة: [`CLAUDE.md`](CLAUDE.md).
