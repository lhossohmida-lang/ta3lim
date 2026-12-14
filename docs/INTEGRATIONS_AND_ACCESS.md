# INTEGRATIONS AND ACCESS — تقرير الاتصالات والصلاحيات المطلوبة

> أُعد هذا التقرير بعد فحص `.env.local` (أسماء المتغيرات وحالة التعبئة فقط دون كشف أي قيمة)، واختبار CLI (`git`, `gh`, `supabase`, `firebase`, `vercel`, `rustc/cargo`, `adb`)، وفحص استجابة خادم Supabase عبر HTTP. آخر تحديث: 2026-12-02.

---

## 1. جدول الحالة الموحد للخدمات والتكاملات

| الخدمة | الغرض | الحالة الحالية | الصلاحية المطلوبة | التثبيت المطلوب | الخطوات الدقيقة | التحقق | المخاطر |
|---|---|---|---|---|---|---|---|
| **Git & GitHub** | حفظ التغييرات المحلية أو مزامنتها | الشيفرة والتوثيق المعدّلان ما زالا محليين؛ لا commit ولا نشر؛ `gh` غير لازم لتنفيذ هذه التغييرات المحلية | تسجيل الدخول بـ GitHub مطلوب فقط إذا طلبت إدارة PR أو إصدار عبر GitHub | `gh` مثبّت | لا يلزم إجراء للوصول المحلي. | `git status` | لا توجد عملية رفع أو حذف في هذه المهمة |
| **Supabase Database** | ✅ 2026-12-14: migrations `0001..0014` مطبقة على المشروع الجديد `kxidwjjuqhohlxemxqab` (منظمة Ta3lim) عبر موصل Supabase، بتحقق SHA-256 من كل ملف؛ تسجيل الدخول الحقيقي متحقق (الخطأ المتوقع لحساب غير موجود). لا بيانات تجريبية | — |
| **Supabase CLI & Edge Functions** | نشر وفحص دوال `ai-assistant`, `live-provider`, `push-dispatch` وضبط أسرار الخادم | `supabase` CLI v3.4.0 يعمل عبر `pnpm dlx supabase`، لكن **غير مسجل الدخول** (`AccessTokenRequiredError`) | تسجيل دخول Supabase CLI وربط المشروع `gyjmfgjkkoilxxwxwjgt` | موجود عبر `pnpm dlx supabase` | 1. `npx supabase login`<br>2. `npx supabase link --project-ref gyjmfgjkkoilxxwxwjgt` | `npx supabase projects list` و`npx supabase functions list` | متوسطة (نشر دوال الخادم فقط بعد موافقتك) |
| **Supabase Auth Providers** | تفعيل Google Sign-In وPhone OTP وروابط Redirect | `/auth/v1/settings` يظهر `google: false`, `phone: false`؛ `PUBLIC_APP_URL` فارغ | إعداد Google OAuth وSMS في لوحة Supabase + ضبط `PUBLIC_APP_URL` | لوحة Supabase (متصفح) | 1. Authentication > Providers > Google (Client ID/Secret).<br>2. Authentication > URL Configuration إضافة النطاق و`http://localhost:5173/**` و`app.t3lime://auth/callback` و`ta3lim://auth/callback`.<br>3. تعبئة `PUBLIC_APP_URL` في `.env.local`. | `/auth/v1/settings` يظهر `google: true` | منخفضة |
| **Firebase (FCM Push)** | الإشعارات الفورية للويب وAndroid | `PUBLIC_FIREBASE_API_KEY/PROJECT_ID/SENDER_ID/APP_ID` و`google-services.json` موجودة لمشروع `ta3lim-5e95c`؛ **`PUBLIC_FIREBASE_VAPID_KEY` فارغ**؛ حساب `firebase` CLI الحالي (`anisbogla@gmail.com`) لا يرى `ta3lim-5e95c` | تسجيل دخول Firebase بالحساب المالك لـ `ta3lim-5e95c` + نسخ VAPID key + تنزيل Service Account JSON | `firebase` مثبّت (15.26.0) | 1. `firebase login --reauth` بالحساب الصحيح.<br>2. من Firebase Console > Cloud Messaging انسخ Web Push VAPID key إلى `PUBLIC_FIREBASE_VAPID_KEY` في `.env.local`.<br>3. أنشئ Service Account JSON واضبطه سرّاً في Supabase عبر `npx supabase secrets set FCM_SERVICE_ACCOUNT_JSON=...` و`PUSH_WEBHOOK_SECRET=...`. | `firebase projects:list` يظهر `ta3lim-5e95c`، وزر اختبار الإشعار في `/admin/broadcast` | منخفضة (لا ترفع ملف service account إلى Git أبداً) |
| **OpenRouter (AI)** | تشغيل المساعد الذكي الحقيقي للمدير والأستاذ | يعمل حالياً بوضع محلي/تجريبي (`mock: true`) | مفتاح `OPENROUTER_API_KEY` مضبوط في أسرار Supabase Edge | لا يلزم | `npx supabase secrets set OPENROUTER_API_KEY=sk-or-...` (مباشرة من طرفيتك) | استدعاء `/admin/ai` أو `/teacher/ai` يعيد إجابة حقيقية دون شارة الوضع التجريبي | منخفضة (تكلفة استخدام حسب الرصيد) |
| **Cloudflare Stream (Live)** | البث المباشر RTMPS ← HLS والتسجيل التلقائي | يعمل حالياً بوضع `mock` (`DEMO_HLS`) | حساب Cloudflare Stream + Webhook secret | لا يلزم | `npx supabase secrets set LIVE_PROVIDER=cloudflare CF_ACCOUNT_ID=... CF_STREAM_TOKEN=... CF_STREAM_CUSTOMER_CODE=... LIVE_WEBHOOK_SECRET=...` ثم ضبط Webhook في Cloudflare | جدولة بث تعطي رابط RTMPS حقيقي | منخفضة (استهلاك دقائق بث) |
| **استضافة الويب** | نشر تطبيق SPA/PWA على نطاق إنتاجي | `vercel`, `wrangler`, `netlify` غير مثبّتة محلياً | اختيار المنصة (Cloudflare Pages موصى به في `DEPLOYMENT.md` أو Vercel) وتسجيل الدخول | تثبيت `wrangler` أو `vercel` عند الاختيار | تسجيل دخول المزود المختار وربط مجلد `build/` | فتح الرابط الإنتاجي والتحقق من PWA + CSP | متوسطة (نشر للعامة فقط بعد الموافقة) |
| **توقيع وبناء Android / Windows** | إصدار APK إنتاجي موقّع وتطبيق Windows EXE | Android Debug يعمل؛ `android/keystore.properties` مفقود؛ محاكي Android `offline` دون تسريع x86؛ **Rust + MSVC غير مثبتين** | 1. إنشاء keystore بـ `pnpm keys:android` (عند الرغبة بالإصدار).<br>2. جهاز Android حقيقي أو تسريع محاكي.<br>3. تثبيت Rust + MSVC Build Tools لبناء Windows | Rustup + VS Build Tools 2022 لـ Windows | تنفيذ `pnpm keys:android` أو تثبيت Rust/MSVC عند الحاجة لبناء Windows | `pnpm android:build` / `pnpm tauri:build` | عالية: فقدان keystore يمنع تحديث التطبيق المثبّت |

---

## 2. مبدأ الأمان وعدم مشاركة الأسرار

- **ممنوع لصق أي سرّ في المحادثة**: لا ترسل كلمات سر القاعدة، `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, `FCM_SERVICE_ACCOUNT_JSON`, `OPENROUTER_API_KEY`, `CF_STREAM_TOKEN`, أو مفاتيح التوقيع داخل الدردشة.
- ضع القيم المحلية في `.env.local` مباشرةً على جهازك، وأسرار Edge Functions عبر أمر `npx supabase secrets set` في طرفيتك الخاصة، ثم أخبرني بأن الخطوة اكتملت لأتحقق منها تقنياً دون طباعة القيم.
