# PROJECT AUDIT — التدقيق التقني الشامل لمشروع «تعلّم» (Ta3lim / Taallam)

> تاريخ الفحص: 2026-12-02  
> نطاق الفحص: فحص غير تدميري لكامل المستودع دون تعديل الكود المصدري أو إعادة ضبط التغييرات غير المحفوظة.

## تحديث التنفيذ بعد التدقيق — 2026-12-02

السطور التالية في الأقسام 2–8 تحفظ **لقطة خط الأساس قبل التنفيذ**؛ لا تصف الحالة الحالية. بعد التدقيق نُفذ محلياً ما يلي:

- تأكد أن المشروع **SvelteKit 3 + Svelte 5 + TypeScript**، وليس React؛ أبقينا البنية القائمة كما هي.
- فُصلت لوحات وتنقل ومسارات التلميذ والأستاذ والمدير؛ اختبارات الدور تمنع التنقل والوصول غير المسموح، وMigration `0013` تمنع واجهات ألعاب التلميذ عبر RPC وRLS.
- Migration `0014` تضيف للأستاذ بيانات التلاميذ النشطين والدروس المنشورة ومشاهدة 7 أيام والنشاط الحديث، وللمدير مقارنة إيرادات الشهر وأحدث المستخدمين والدفعات المعلقة، مع تحقق الصلاحيات على الخادم.
- أصلحت تسميات الوصول والترجمات التي رُصدت في مفاتيح الإصدارات وإعدادات المدير والمستخدمين وبنك الامتحانات.
- مراجعة `pnpm verify` بعد التغييرات: **0 أخطاء و0 تحذيرات، 84/84 اختباراً** (50 قاعدة بيانات + 34 وحدة). E2E الأدوار نجح 10/10، وتدقيق WCAG والاستجابة نجح 12 مع حالتي تخطٍّ مقصودتين، والمجموعة الكاملة نجحت **57/57 مع 7 تخطٍّ مقصود** على Desktop/Mobile. كشف التدقيق تجاوزاً على الهاتف في مرشحات `/admin/users` وأصلحته؛ إعادة الاختبار لكل صفحات الوصول لم تسجل تجاوزات.
- بناء Supabase للويب نجح: 3.9MB، وJS أولي 205.4KB gzip، دون PGlite أو حسابات تجربة. APK debug أعيد بناؤه (13,836,048 بايت) بأصول إنتاجية دون PGlite أو حسابات تجربة. حزمة إصدار الويب التجريبية 1,743,685 بايت وفحصها لا يكتشف أسراراً. لا نشر ولا commit.
- لا تزال قاعدة Supabase بلا schema (`subjects` يعيد `PGRST205`) ولا يوجد `SUPABASE_DB_URL` محلياً. لا يمكن تطبيق migrations أو تأكيد login الإنتاجي حتى يضاف Session Pooler URI إلى `.env.local` على الجهاز. مفاتيح OAuth/SMS/FCM/AI/Cloudflare والتوقيع والأجهزة الحقيقية تبقى اعتماديات مستقلة.

---

## 1. التقنيات والمكدس الفعلي للمشروع

| الطبقة | التقنية الفعلية في المستودع | الدليل |
|---|---|---|
| إطار الواجهة | **SvelteKit 3** (`@sveltejs/kit` ^3.4.1) + **Svelte 5** (^5.59.2، وضع Runes) + **TypeScript strict** (^6.0.3) | `package.json`, `vite.config.ts`, `tsconfig.json` |
| وضع البناء | `@sveltejs/adapter-static` (SPA fallback إلى `index.html` + `prerender` لمسار `/welcome` + `root-first-paint` في `app.html`) | `vite.config.ts`, `src/routes/welcome/+layout.ts`, `src/app.html` |
| حزم التطوير | **pnpm 11.9.0** + **Node.js v24.16.0** + **Vite 8.4.0** | `package.json`, `pnpm-lock.yaml` |
| التصميم والخطوط | CSS مخصص مع رموز تصميم (`src/lib/design/tokens.css`) + خصائص منطقية RTL إلزامية + خط `@fontsource/ibm-plex-sans-arabic` + أيقونات `@lucide/svelte` (~1.81.0) | `src/app.css`, `src/lib/design/tokens.css`, `scripts/lint-rtl.mjs` |
| اللغات | العربية (افتراضي RTL) + الفرنسية (`fr` من نوع `Dict` مطابق 100% للمفاتيح، LTR) | `src/lib/i18n/ar.ts`, `src/lib/i18n/fr.ts`, `tests/unit/i18n.test.ts` |
| الخلفية الإنتاجية | **Supabase** (PostgreSQL + Auth + Storage + Realtime + 3 Edge Functions بـ Deno)؛ المشروع `gyjmfgjkkoilxxwxwjgt` | `supabase/migrations/0001..0012`, `supabase/config.toml`, `src/lib/services/driver/supabase/index.ts` |
| المشغّل المحلي للتطوير | **PGlite** (`@electric-sql/pglite` 0.6.1) داخل المتصفح يشغّل نفس ملفات migrations + `supabase/seed/dev_seed.sql` (يُحذف آلياً من بناء الإنتاج عبر `stubLocalOnly`) | `src/lib/services/driver/local/`, `vite.config.ts`, `scripts/check-bundle.mjs` |
| التخزين دون إنترنت | **Dexie** (IndexedDB) + تشفير **AES-GCM** بمفتاح غير قابل للتصدير + رخص 14 يوماً + طابور مزامنة (`outbox`) | `src/lib/offline/*`, `src/service-worker.ts` |
| الوسائط والملفات | `hls.js` (^1.7.4) + `pdfjs-dist` (^6.5.438) + `tus-js-client` (^4.3.1) | `src/lib/components/lesson/*`, `src/lib/services/driver/supabase/index.ts` |
| المنصات المتعددة | Web/PWA + **Android / Android TV** (Capacitor 8 + إضافات Java `AppUpdaterPlugin` و`SecureScreenPlugin`) + **Windows** (Tauri 2) | `capacitor.config.ts`, `android/`, `src-tauri/` |
| الاختبارات | **Vitest 5** (اختبارات وحدة + قاعدة بيانات PGlite) + **Playwright** + `@axe-core/playwright` | `tests/unit/`, `tests/db/`, `tests/e2e/`, `playwright.config.ts` |

---

## 2. حالة Git والعمل غير المحفوظ من الجلسات السابقة

- **الفرع الحالي**: `main` (متطابق مع `origin/main` على `https://github.com/lhossohmida-lang/ta3lim.git`).
- **آخر الالتزامات**: 13 التزاماً موثقاً من `d6d1dc9` حتى `cbc3c51` (`test(offline): end-to-end encrypted downloads; fix expired-copy handling`).
- **ملفات معدّلة غير مُرحّلة (14 ملفاً)**:
  - التوثيق: `docs/project/{DECISIONS,FEATURES,IMPLEMENTATION_PLAN,PROGRESS,SYSTEM_ARCHITECTURE,TESTING_STRATEGY}.md`
  - تحسين العرض الأول: `src/app.html`, `src/routes/+page.svelte`, `src/routes/welcome/+page.svelte`, `scripts/serve-static.mjs`
  - متانة PGlite المحلي: `src/lib/services/driver/local/engine.ts`, `src/lib/services/driver/local/index.ts`
  - الاختبارات: `tests/db/interaction.test.ts`, `tests/e2e/a11y.e2e.ts`
- **ملفات جديدة غير متعقبة (9 ملفات)**:
  - `src/lib/components/PublicLanding.svelte`, `src/routes/welcome/+layout.ts`
  - `supabase/migrations/0012_live_noop_update_guard.sql`
  - `tests/e2e/{devices,exam,landing,workflows,zz-sanity}.e2e.ts`
  - `docsdesign-referencetaallam-reference.webp.png` (نسخة غير منظمة الاسم للصورة المرجعية محفوظة في الجذر بدلاً من مجلد `docs/design-reference/`) — نُقلت في 2026-12-13 إلى `docs/design-reference/taallam-reference.png`
- **قرار مطلوب من المالك قبل البدء بالتعديلات**: تم الحفاظ على كل هذه التغييرات دون مسح أو ترحيل. يُستحسن حسم حفظها (commit) أو عزلها في فرع عمل آمن قبل بدء مرحلتي الإنقاذ وإعادة التصميم.

---

## 3. نتيجة خط الأساس الفعلي (`pnpm verify`)

تم تشغيل `pnpm verify` بتاريخ 2026-12-02 ونجح بالكامل:
- `svelte-check --tsconfig ./tsconfig.json --threshold error`: **0 أخطاء، 0 تحذيرات**.
- `prettier --check .`: كل الملفات المطابقة متوافقة.
- `eslint .` + `node scripts/lint-rtl.mjs`: ناجح (لا توجد خصائص اتجاه فيزيائية `left/right`).
- `vitest --run`: **10 ملفات اختبار، 80 اختباراً ناجحاً** (34 اختبار وحدة + 46 اختبار قاعدة بيانات RLS/RPC على PGlite).

---

## 4. ما يعمل بالفعل (محلياً على PGlite وضمن الاختبارات)

- نواة قاعدة البيانات الكاملة عبر 12 ملف migration (`supabase/migrations/0001..0012`) مع سياسات RLS ودوال `SECURITY DEFINER` وحاويات التخزين.
- المصادقة المحلية (التسجيل، الدخول، الخروج، حد 3 أجهزة وإخراج جهاز، MFA المدير بـ TOTP، استعادة/تعيين كلمة السر).
- تجربة التلميذ كاملة محلياً: التهيئة (onboarding)، الرئيسية، المواد، مساحات الأساتذة، الفصول والدروس (فيديو HLS/MP4، PDF، معرض صور، ملفات، QCM، امتحان ورقي)، العلامة المائية المتحركة، التحميل المشفر دون إنترنت + الرخص، طابور المزامنة، الآجال، اللايف، الدردشة الفورية مع الفلترة والتقارير، الألعاب التنافسية + الشبح، بنك الامتحانات، البحث العام والتوصيات، الإشعارات، والاشتراك اليدوي عبر CCP/BaridiMob.
- تجربة الأستاذ محلياً: لوحة الأستاذ، إدارة المساحات والفصول (سحب وإفلات)، محرر الدروس، رفع الملفات، منشئ QCM، طابور التصحيح، المصحح المتجهي فوق الصور + ملاحظة صوتية، المتأخرون والإعفاء، جدولة وإدارة البث، المحذوفات، الإحصائيات، والمساعد الذكي المحلي.
- تجربة المدير محلياً: لوحة المؤشرات، مراجعة الدفعات والوصولات، الاشتراكات، إدارة المستخدمين، المواد، الأساتذة، الدردشات والبلاغات، المتأخرون، الإرسال العام، بنك الامتحانات، أسئلة الألعاب، الإعدادات، الإصدارات، سجل التدقيق، وأخطاء العميل.
- ضوابط الجودة: حارس حزمة الإنتاج (`stubLocalOnly` + `check-bundle`), اختبارات التلفاز D-pad، واختبارات WCAG 2.2 AA.

---

## 5. ما يعمل جزئياً أو يعتمد على وضع تجريبي (Mock)

| المكون | الحالة الحالية | ما ينقصه للتشغيل الحقيقي |
|---|---|---|
| **قاعدة Supabase الحقيقية** | رابط المشروع والمفتاح العام موجودان في `.env.local`؛ `/auth/v1/settings` يرد `200 OK` | `/rest/v1/subjects` يرد `404 PGRST205` — **لم تُطبّق أي من ملفات `migrations` على القاعدة البعيدة بعد**؛ `SUPABASE_DB_URL` و`SUPABASE_SERVICE_ROLE_KEY` فارغان |
| **Google OAuth وOTP الهاتف** | الكود والواجهات مكتملة (`GoogleButton.svelte`, `settings/security`) | معطلان في إعدادات Supabase Auth (`external.google = false`, `external.phone = false`)، و`PUBLIC_APP_URL` فارغ |
| **الإشعارات الفورية (FCM Push)** | `google-services.json` لـ Android موجود + Edge Function `push-dispatch` جاهزة | `PUBLIC_FIREBASE_VAPID_KEY` فارغ في `.env.local`، و`FCM_SERVICE_ACCOUNT_JSON` وDatabase Webhook غير مضبوطين؛ حساب Firebase CLI النشط (`anisbogla@gmail.com`) لا يرى مشروع `ta3lim-5e95c` |
| **البث المباشر الحقيقي** | يعمل بالوضع التجريبي (`DEMO_HLS`)؛ Edge Function `live-provider` تدعم Cloudflare Stream | غير منشورة على Supabase وتنتظر أسرار `LIVE_PROVIDER=cloudflare`, `CF_ACCOUNT_ID`, `CF_STREAM_TOKEN`, `CF_STREAM_CUSTOMER_CODE`, `LIVE_WEBHOOK_SECRET` |
| **المساعد الذكي (AI)** | يعمل بملخص محلي (`localAi`); Edge Function `ai-assistant` تدعم OpenRouter | غير منشورة على Supabase وتنتظر `OPENROUTER_API_KEY` |
| **تطبيق Android** | APK debug مبني مسبقاً (13.4 MiB) وإضافات Java مكتوبة | `android/keystore.properties` مفقود (لتوقيع الإنتاج)، والمحاكي بقي `offline` لغياب تسريع x86 |
| **تطبيق Windows (Tauri 2)** | ملفات `src-tauri/` مكتوبة | `rustc`/`cargo`/MSVC غير مثبتين على الجهاز؛ `pubkey` في `tauri.conf.json` لا يزال نصاً مؤقتاً (`RUN_pnpm_keys:tauri_TO_SET_THE_PUBLIC_KEY`) |
| **النشر والتحديثات الموحدة** | `scripts/release.mjs --dry --target local` يعمل | لم يتم إعداد استضافة الويب (`wrangler`/`vercel` غير مثبتين) ولا نشر فعلي إلى Storage `releases` |

---

## 6. الأخطاء والفجوات والاختلالات المكتشفة في الكود والاختبارات

1. **ملف اختبار E2E مكرر بالكامل**:
   - `tests/e2e/zz-sanity.e2e.ts` (غير متعقب) مطابق بالبايت (`11545` بايت) لـ `tests/e2e/a11y.e2e.ts`، ما يضاعف زمن تشغيل اختبارات Playwright دون فائدة.
2. **خلل إمكانية الوصول في `src/routes/admin/releases/+page.svelte` (سطر 43)**:
   - `<Toggle label="" ... />` يترك مفتاح التبديل دون اسم وصول (لم يظهر في اختبارات a11y لأن جدول `releases` فارغ في البيانات التجريبية!).
3. **نصوص إنجليزية غير مترجمة في لوحة المدير**:
   - `src/routes/admin/settings/+page.svelte`: `"{t('admin.chatFilter')} — links"`, `"{t('admin.chatFilter')} — phones"`, `"BAC"`, `"BEM"`, `"Support"`.
   - `src/routes/admin/users/+page.svelte`: أدوار `student`, `teacher`, `admin` غير مترجمة عبر `t()`.
   - `src/routes/admin/users/[id]/+page.svelte`: خيارات `gift`, `manual` غير مترجمة.
   - `src/routes/admin/bank/+page.svelte`: `label="Session"`.
4. **عرض الأستاذ عندما يفتح المدير `/teacher`**:
   - في `supabase/migrations/0010_feeds_admin_jobs.sql` (سطر 150)، `teacher_dashboard()` يحتوي شرط `where sp.teacher_id = v_uid or (private.is_admin() and false)`، ما يجعل لوحة الأستاذ فارغة من المواد عند دخول المدير إليها من القائمة الجانبية.
5. **عدم تطابق طفيف في التوثيق والمسارات**:
   - `docs/project/SYSTEM_ARCHITECTURE.md §6` يذكر `/verify-phone` و`/games/profile` و`src/lib/domain/routing.ts` يذكر `/offline` في `NEUTRAL_ROUTES`، بينما لا توجد هذه المسارات الثلاثة في `src/routes/` (تأكيد الهاتف داخل `/settings/security` وملف الألعاب داخل `/games`).
6. **تغطية E2E الناقصة الموثقة في `TESTING_STRATEGY.md`**:
   - تدفق حل QCM دون اتصال ثم المزامنة عند عودة الاتصال غير مغطى في E2E؛ كما لم يُتحقق بعد من المجموعة الكاملة لـ Playwright بعد إصلاح `a11y.e2e.ts` وتعديلات `workflows.e2e.ts`.
7. **فجوة التصميم البصري مقارنة بالمرجع المطلوب**:
   - التصميم الحالي يتبع هوية «زمردي أحادي هادئ موحّد» (`#0E7662` على خلفية `#FAFAF9`) لجميع الأدوار مع بطاقات خطية بسيطة، ولا يطبّق بعد السمات الثلاث المتمايزة ولا تخطيطات الشاشات المرجعية (Glassmorphism الأزرق/السماوي للتلميذ، Modern Bento الزمردي/النعناعي للأستاذ، Soft Minimal البنفسجي/الذهبي مع الشريط الجانبي الكحلي الداكن للمدير) ولا شاشات المقطع السفلي (مشغل الدرس ذو التبويبات ومفاتيح السرعة، شاشة الواجبات المبوبة، عداد الحصة المباشرة مع زر التقويم، تسجيل الدخول مع إظهار كلمة السر، والتحقق بخطوتين بـ 6 خانات + مؤقت).

---

## 7. الخدمات المتصلة حالياً مقابل التي تحتاج تدخلك

- **متصل وقابل للفحص**:
  - خادم مصادقة Supabase (`https://gyjmfgjkkoilxxwxwjgt.supabase.co/auth/v1/settings` يرد `200`).
  - المستودع البعيد لـ Git (`origin` مضبوط على `github.com/lhossohmida-lang/ta3lim.git`).
  - Firebase CLI مسجّل الدخول حالياً بحساب `anisbogla@gmail.com` (لكنه يعرض 8 مشاريع أخرى ولا يتضمن `ta3lim-5e95c`).
  - Android SDK 36 + `adb` مثبّتان محلياً.
- **يحتاج تدخلك / تفويضك**:
  1. قرار التعامل مع الملفات الـ 23 غير المحفوظة في Git (المعدّلة وغير المتعقبة).
  2. توفير `SUPABASE_DB_URL` (Session Pooler) و`SUPABASE_SERVICE_ROLE_KEY` في `.env.local` + الموافقة الصريحة على تنفيذ `pnpm db:push` على المشروع `gyjmfgjkkoilxxwxwjgt`.
  3. تسجيل دخول `npx supabase login` لنشر ومراقبة Edge Functions.
  4. ضبط `PUBLIC_FIREBASE_VAPID_KEY` في `.env.local` وتوفير `FCM_SERVICE_ACCOUNT_JSON` (والتحقق من حساب Google المالك لمشروع `ta3lim-5e95c`).
  5. تسجيل دخول `gh auth login` (إن رغبت في إدارة PR/Releases عبر GitHub CLI).
  6. (اختياري/حسب الخدمات الإنتاجية) تفعيل Google OAuth وSMS OTP في لوحة Supabase، مفاتيح OpenRouter وCloudflare Stream، اختيار منصة استضافة الويب (`PUBLIC_APP_URL`), ومفاتيح التوقيع لـ Android/Tauri.

---

## 8. تقسيم المهام الفورية مقابل المعتمدة على التدخل

- **مهام يمكن تنفيذها فوراً دون انتظار تدخلك (بمجرد موافقتك على خطة العمل وحفظ حالة Git)**:
  - المرحلة 2 (إنقاذ الكود): تنظيف تكرار `zz-sanity.e2e.ts`، إصلاح `<Toggle label="">` في الإصدارات، ترجمة النصوص المتبقية في صفحات المدير، معالجة سلوك `teacher_dashboard()` للمدير وملفات التوجيه الميتة، وإكمال اختبارات E2E المفقودة (بما فيها مزامنة QCM دون اتصال).
  - المرحلة 3–7 و9: بناء نظام التصميم متعدد السمات حسب الدور (Student Glassmorphism / Teacher Bento / Admin Soft Minimal)، إعادة تصميم جميع الشاشات الرئيسية والثانوية بدقة مطابقة للصورة المرجعية مع الحفاظ الكامل على كل الوظائف واختبارات WCAG AA وRTL وميزانية الحزمة (≤ 250KB gzip)، ثم التحقق بالمتصفح الحقيقي على المقاسات الستة.
- **مهام تنتظر تدخلك / اعتمادك**:
  - تطبيق migrations على قاعدة Supabase الإنتاجية (`pnpm db:push`) ونشر Edge Functions وإعداد حسابات الإنتاج (Auth Google/OTP, FCM, OpenRouter, Cloudflare Stream, استضافة الويب، Android/Windows release signing).
