# ENVIRONMENT AND SECRETS — متغيرات البيئة والأسرار

> لا تُكتب قيمة أي سر في هذا الملف أو أي ملف في Git. القيم المحلية في `.env.local` (مستثنى من Git).
> القالب: `.env.example`. أسرار الخادم في Supabase Edge Function Secrets.

## 1. متغيرات العميل (عامة بطبيعتها — تُضمّن في الحزمة)
| المتغير | المصدر | مطلوب | ملاحظات |
|---------|--------|-------|---------|
| `PUBLIC_BACKEND` | — | نعم | `local` (افتراضي، PGlite) أو `supabase` |
| `PUBLIC_SUPABASE_URL` | Supabase > Settings > API | للإنتاج | `https://gyjmfgjkkoilxxwxwjgt.supabase.co` |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Settings > API Keys | للإنتاج | مفتاح `sb_publishable_…` (عام، محمي بـ RLS) |
| `PUBLIC_FIREBASE_API_KEY` | Firebase Console > Project settings > Web app | للـ Web Push | عام؛ قيّده بالنطاقات في Google Cloud |
| `PUBLIC_FIREBASE_PROJECT_ID` | نفس المكان | للـ Push | `ta3lim-5e95c` |
| `PUBLIC_FIREBASE_SENDER_ID` | نفس المكان | للـ Push | `374603794778` |
| `PUBLIC_FIREBASE_APP_ID` | نفس المكان | للـ Push | تطبيق الويب |
| `PUBLIC_FIREBASE_VAPID_KEY` | Firebase > Cloud Messaging > Web Push certificates | للـ Web Push | المفتاح العام فقط |
| `PUBLIC_RELEASES_BASE_URL` | — | للتحديث | `https://<ref>.supabase.co/storage/v1/object/public/releases` |
| `PUBLIC_RELEASE_CHANNEL` | — | لا | `stable` |
| `PUBLIC_APP_URL` | — | للإنتاج | نطاق الويب (OAuth redirect) |

ملف Android `android/app/google-services.json` (من Firebase) — مستثنى من Git، يُنسخ يدوياً.

## 2. أسرار الخادم والأدوات (لا تُضمن في أي عميل)
| السر | أين يوضع | يستعمله | كيف تختبره |
|------|---------|---------|-----------|
| `SUPABASE_DB_URL` | `.env.local` | `pnpm db:push`, `db:backup` | `pnpm db:push -- --dry` يتصل ويعرض المعلق |
| `SUPABASE_SERVICE_ROLE_KEY` (أو `sb_secret_…`) | `.env.local` + تلقائي في Edge Functions | `release.mjs`, `storage:backup` | `pnpm release -- --dry --check-remote` |
| `SUPABASE_ACCESS_TOKEN` | بيئة الطرفية (اختياري) | `supabase functions deploy` | `npx supabase projects list` |
| `OPENROUTER_API_KEY` | Edge secret | `ai-assistant` | سؤال من `/admin/ai` يعيد جواباً حقيقياً (لا «وضع تجريبي») |
| `AI_MODEL` | Edge secret (اختياري) | `ai-assistant` | افتراضي `anthropic/claude-sonnet-4.5` |
| `FCM_SERVICE_ACCOUNT_JSON` | Edge secret | `push-dispatch` | زر «إرسال إشعار تجريبي» في `/admin/broadcast` |
| `LIVE_PROVIDER` | Edge secret | `live-provider` | `mock` أو `cloudflare` |
| `CF_ACCOUNT_ID`, `CF_STREAM_TOKEN` | Edge secret | `live-provider` | جدولة لايف ⇐ يظهر رابط RTMPS حقيقي |
| `LIVE_WEBHOOK_SECRET` | Edge secret + لوحة Cloudflare | `live-provider` webhook | بدء بث من OBS ⇐ الحالة تتحول `live` |
| `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | `.env.local` / `android/keystore.properties` | توقيع APK | `pnpm android:build` ينتج APK موقعاً (`apksigner verify`) |
| `TAURI_SIGNING_PRIVATE_KEY` (مسار أو محتوى), `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | `.env.local` | توقيع تحديثات Windows | `pnpm tauri:build` ينتج `.sig` |
| `GITHUB_TOKEN` | `.env.local` (اختياري) | `RELEASE_TARGET=github` | `pnpm release -- --dry --check-remote` |
| SMS provider (Twilio…) | لوحة Supabase > Auth > Phone | OTP الهاتف | إرسال OTP إلى رقمك |
| Google OAuth Client ID/Secret | لوحة Supabase > Auth > Google | Google Sign-In | زر Google على `/login` |

## 3. ما يحتاج حساباً خارجياً (وحالته)
| الخدمة | لماذا | البديل المحلي الحالي |
|--------|-------|---------------------|
| Supabase (موجود: URL + publishable key) | القاعدة والمصادقة | المشغل المحلي PGlite |
| كلمة سر قاعدة Supabase | تطبيق migrations | — (مطلوب لـ `db:push`) |
| Firebase (موجود: مشروع `ta3lim-5e95c`) | Push | إشعارات داخلية فقط |
| Firebase service account | إرسال Push من الخادم | — |
| Google Cloud OAuth client | Google Sign-In | بريد/كلمة سر |
| مزود SMS | OTP الهاتف | رمز ثابت `123456` محلياً |
| OpenRouter | AI | مزود mock يجيب من الإحصائيات |
| Cloudflare Stream | البث المباشر | مزود mock (فيديو HLS تجريبي) |
| استضافة الويب (Cloudflare Pages…) | نشر الويب | `pnpm preview` |

## 4. التدوير والإبطال
| السر | التدوير |
|------|---------|
| Supabase publishable/secret keys | Dashboard > Settings > API Keys > إنشاء مفتاح جديد ⇐ تحديث `.env.local`/البناء ⇐ حذف القديم |
| كلمة سر القاعدة | Dashboard > Database > Reset password ⇐ تحديث `SUPABASE_DB_URL` |
| OpenRouter | لوحة OpenRouter > Keys > Revoke ⇐ `supabase secrets set OPENROUTER_API_KEY=…` |
| FCM service account | Google Cloud > IAM > Service accounts > Keys > حذف ⇐ إنشاء ⇐ `secrets set` |
| Cloudflare token | Cloudflare > API Tokens > Roll |
| Android keystore | **لا يُدور** (فقدانه = لا تحديثات للمثبتين). احفظ نسختين مشفرتين خارج الجهاز |
| Tauri minisign | تدوير ممكن بإصدار وسيط يحمل المفتاح العام الجديد، موقّع بالمفتاح القديم |

## 5. ملاحظة أمنية عن القيم التي شاركتها
مفتاح Supabase `publishable` ومفتاح Firebase web `apiKey` **ليسا أسراراً** (يُضمنان في كل عميل والحماية بـ RLS/قواعد Firebase)،
لذلك وُضعا في `.env.local` فقط. قيّد مفتاح Firebase في Google Cloud Console (APIs & Services > Credentials):
Android ⇐ الحزمة `app.t3lime` + بصمة SHA-1؛ Web ⇐ نطاقات الموقع.
