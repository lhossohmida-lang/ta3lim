# FEATURES — سجل الميزات

الحالات: ⬜ لم يبدأ · 🟨 منفذ، ينقصه تحقق على جهاز حقيقي · ✅ منفذ ومختبر · 🔑 منفذ ويعمل بـ Mock، ينتظر مفتاحاً/حساباً · ⛔ محظور بقيد خارجي (موثق)
التفاصيل والشروط في `MASTER_PRD.md`. الاختصارات: SQL = `supabase/migrations`, S = `src/lib/services`, R = `src/routes`, C = `src/lib/components`.
اختبارات: `tests/db/*` (PGlite، 50) · `tests/unit/*` (34) · `tests/e2e/*` (Playwright؛ نتيجة آخر تشغيل مسجلة في `PROGRESS.md`).
آخر تحديث: 2026-12-02

## الأساس
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| FND-01 | SvelteKit 3 + TS strict؛ SPA fallback مع first paint ثابت للجذر وprerender للترحيب | ✅ | `vite.config.ts`, `src/app.html`, `src/routes/+layout.*`, `R/welcome/+layout.ts`, `C/PublicLanding.svelte` | `pnpm check`, `pnpm build`, `tests/e2e/landing.e2e.ts` |
| FND-02 | رموز التصميم + مكونات UI | ✅ | `src/lib/design/tokens.css`, `C/ui/*` | e2e، `scripts/lint-rtl.mjs` |
| DES-01 | واجهة المرجع 2 (`design.md`): ألوان الأدوار، الشريط العلوي، شريط التبويب، البطاقات، صفحة الطالب، لوحة الأستاذ ولوحة المدير (بطاقات KPI، مخطط الإيرادات الشهري، المدفوعات المعلقة) | ✅ (فجوات بيانات موثقة في D-048: منحنيات KPI غير الإيرادات، سلسلة يومية لـ30 يوماً، سلسلة الاشتراكات) | `src/lib/design/tokens.css`, `src/app.css`, `C/AppShell.svelte`, `C/ui/{Card,Button,Badge,IconButton,PageHeader,SectionHeader,StatTile,ListRow,ProgressRing,Sparkline,LineChart,Input,Segmented}.svelte`, `C/{SubjectCard,LiveCircles,LessonIcon}.svelte`, `src/routes/{home,teacher,admin}/+page.svelte`, `src/lib/domain/time.ts` (`monthSeries`), `docs/project/DESIGN_SYSTEM.md` | `tests/unit/tokens.test.ts` (تباين AA لكل لوحة دور ولكل محطة تدرج تحت النص الأبيض)، `tests/unit/i18n.test.ts` (اليوم بتوقيت الجزائر)، `tests/unit/domain.test.ts` (سلسلة الأشهر: أصفار حقيقية، رأس السنة، الحد الأقصى)، `tests/e2e/student.e2e.ts` و`roles.e2e.ts` (ترتيب كتل المرجع للطالب والمدير)، `tv.e2e.ts`، `a11y.e2e.ts` |
| DES-02 | صفحة الترحيب بتصميم المالك (D-052): لوحة بنفسجية، زخارف متجهية وموجة، أزرار متدرجة بأيقونات، بطاقات ميزات ملوّنة بأسهم تقود إلى إنشاء الحساب، فاتح وداكن | ✅ | `src/lib/components/PublicLanding.svelte`, `src/app.html` | e2e `landing` (أول رسم وLCP)، `a11y` (axe فاتح/داكن، أهداف اللمس) |
| FND-03 | i18n عربي/فرنسي + RTL (الفرنسية كاملة) | ✅ | `src/lib/i18n/*` (`fr` من النوع `Dict`)، `src/lib/domain/wilayas.ts` (`WILAYAS_FR`) | `tests/unit/i18n.test.ts` (المفاتيح، القوائم، المتغيرات، لا نص عربي في الفرنسية ولا في المكونات)، e2e «French switches the layout to LTR» و«French covers the signed-in screens» |
| FND-04 | مشغل محلي PGlite (نفس migrations، كل كتابة محفوظة قبل الرد — D-039) | ✅ | `S/driver/local/*`, `supabase/local/bootstrap.sql`, `supabase/seed/dev_seed.sql` | `tests/db/seed.test.ts`، كل e2e |
| FND-05 | مشغل Supabase | 🟨 | `S/driver/supabase/index.ts` | القاعدة مطبقة على المشروع الإنتاجي `kxidwjjuqhohlxemxqab` (D-046): 51 جدولاً كلها RLS، 9 حاويات تخزين، Realtime، pg_cron؛ بناء الإنتاج يصل إلى Auth الحقيقي (خطأ متوقع لحساب غير موجود). ينقص: تجربة كاملة بحساب حقيقي (حساب المدير)؛ صلاحيات الدوال 0015 (D-049) مطبقة 2026-12-15 ويختبرها `tests/db/migrations.test.ts` |
| FND-06 | الاختبارات (Vitest + PGlite + Playwright) | ✅ | `vite.config.ts`, `playwright.config.ts`, `tests/` | `pnpm verify`, `pnpm test:e2e` |

## المستخدمون والصلاحيات
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| AUTH-01/02 | تسجيل ودخول | ✅ | SQL `0001`, R `login`, `register` | `identity.test.ts`، e2e |
| AUTH-03 | Google Sign-In | 🔑 | `C/GoogleButton.svelte`, deep links Android/Windows | يتطلب Google OAuth في Supabase |
| AUTH-04 | تأكيد الهاتف OTP | 🔑 | R `settings/security` | محلياً الرمز 123456؛ يتطلب مزود SMS |
| AUTH-05/06/07 | الأجهزة + حد 3 + إخراج جهاز | ✅ | SQL `register_device`, `revoke_device`, R `devices/limit`, `settings/devices` | `identity.test.ts`، `tests/e2e/devices.e2e.ts` (الجهاز الرابع ⇐ شاشة الحد ⇐ إخراج جهاز ⇐ الدخول) |
| AUTH-08 | استعادة الحساب | ✅ | R `recover`, `reset-password` | يدوي (البريد من Supabase) |
| AUTH-09 | MFA المدير + التدقيق | ✅ | `private.is_admin` (aal2), R `mfa`, `admin/audit` | `identity.test.ts`، e2e (المدير) |
| AUTH-10 | RLS لكل الجداول | ✅ | SQL `*` | `migrations.test.ts` (RLS + search_path)، كل اختبارات DB |

## المحتوى
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| CAT-01 | إدارة المواد | ✅ | R `admin/subjects` | `content.test.ts` |
| CAT-02/03/06 | واجهة الأستاذ + إخفاء + بياناته | ✅ | R `admin/teachers`, `teacher/profile`, `spaces/[id]` | `content.test.ts` (الإخفاء) |
| CAT-04/05 | الفصول والدروس + السحب | ✅ | R `teacher/spaces/[id]`, SQL `reorder_*` | `content.test.ts`، e2e (إضافة فصل ودرس) |
| CAT-07 | إحصائيات الأستاذ | ✅ | SQL `teacher_stats`, R `teacher/stats` | يدوي |
| DASH-01/02 | لوحتان منفصلتان للأستاذ والمدير بمؤشرات من قاعدة البيانات | ✅ | SQL `teacher_dashboard` و`admin_dashboard` في `0014_dashboard_metrics.sql`; صفحات `R/teacher`, `R/admin` | `tests/db/dashboard.test.ts` + E2E desktop/mobile للأدوار |
| LES-01/04 | أنواع الدروس + العارضات | ✅ | `C/lesson/*`, R `lessons/[id]` | e2e (فيديو + علامة مائية) |
| LES-02/03 | رفع بتقدم + استئناف TUS | 🟨 | `C/teacher/Uploader.svelte`, Supabase driver (tus-js-client) | محلياً محاكاة التقدم؛ الاستئناف الحقيقي على Supabase |
| LES-05/06/07 | التقدم + الإكمال + الإحصائيات | ✅ | SQL `save_progress` | `content.test.ts` |
| LES-08 | المحذوفات والاسترجاع | ✅ | R `teacher/trash` | `content.test.ts` |
| QCM-01..04 | QCM كامل | ✅ | SQL `quiz_*`, R `lessons/[id]/quiz`, `C/teacher/QuizBuilder.svelte` | `content.test.ts`، e2e |
| EXM-01..05 | امتحان ورقي + تصحيح فوق الصور + صوت | ✅ | SQL `exam_*`, R `lessons/[id]/submit`, `teacher/grading/[id]`, `C/Annotator.svelte`, `C/teacher/VoiceRecorder.svelte` | `content.test.ts`، `tests/e2e/exam.e2e.ts` (صور ⇐ رسم + علامة + ملاحظة ⇐ التلميذ يرى التصحيح) |
| DL-01..07 | الآجال | ✅ | SQL `deadline_state`, `my_deadlines`, `late_students`, R `deadlines` | `content.test.ts`، e2e (البطاقة الحمراء) |

## الاشتراكات والإدارة
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| PAY-01..06 | الدفع اليدوي | ✅ | SQL `payment_*`, R `subscription`, `admin/payments` | `interaction.test.ts`، e2e (قبول وصل) |
| SUB-01..03 | الاشتراكات + التذكير + التحقق | ✅ | SQL `has_active_subscription`, `run_scheduled_jobs` | `interaction.test.ts` |
| ADM-01..11 | لوحة المدير | ✅ | SQL `admin_dashboard`, R `admin/*` | `seed.test.ts`، e2e |
| NOTIF-01, 04..09 | إشعارات داخلية + أنواع + تفضيلات | ✅ | SQL `private.notify`, R `notifications`, `settings/notifications` | `interaction.test.ts`، e2e |
| NOTIF-02/03 | Push Android/Web | 🔑 | `supabase/functions/push-dispatch`, `src/lib/platform/services.ts` | يتطلب FCM service account + VAPID |

## التفاعل
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| LIVE-01..08 | اللايفات (جدولة، دوائر، دردشة، تثبيت، حذف، كتم، بطيء، إعادة، إحصائيات) | ✅ | SQL `0005`, R `live`, `live/[id]`, `teacher/live` | `interaction.test.ts`، e2e `workflows.e2e.ts` + `live-slow-mode.e2e.ts` |
| LIVE-04 | بث RTMPS حقيقي | 🔑 | `supabase/functions/live-provider` | مزود mock محلياً؛ يتطلب Cloudflare Stream |
| CHAT-01..08 | الدردشة | ✅ | SQL `0006`, R `chat`, `chat/[id]`, `admin/chats` | `interaction.test.ts` |
| GAME-01..08 | ألعاب التلميذ + إدارة بنك منفصلة للمدير | ✅ | SQL `0007`, `0008`, `0013`; R `games/*`, `admin/games` | `interaction.test.ts` (طالب/أستاذ/مدير، RPC وRLS)، e2e (مباراة ضد الشبح) |
| BANK-01..08 | بنك الامتحانات | ✅ | SQL `0009`, R `bank`, `bank/[id]`, `admin/bank` | `content.test.ts` (البحث) |
| AI-01..04 | المساعد الذكي | 🔑 | `supabase/functions/ai-assistant`, SQL `ai_context`, `C/AiChat.svelte` | مزود محلي من الإحصائيات؛ يتطلب مفتاح OpenRouter |
| SRCH-01..08 | البحث والتوصيات | ✅ | SQL `search_all`, `recommendations`, R `search` | `content.test.ts` |

## الحماية والمنصات
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| PROT-01 | علامة مائية متحركة | ✅ | `C/Watermark.svelte` | e2e |
| PROT-02 | منع الالتقاط | 🟨 | `SecureScreenPlugin.java`, Tauri `contentProtected` | يتطلب تجربة على جهاز Android/Windows |
| PROT-03..05 | تحميل مشفر + رخصة + قفل | ✅ | `src/lib/offline/downloads.ts`, `crypto.ts`, SQL `issue_offline_license`, R `lessons/[id]`, `downloads` | `tests/unit/offline.test.ts`, `domain.test.ts`، `tests/e2e/downloads.e2e.ts` (التشفير على القرص، الفتح دون اتصال، القفل عند الانتهاء، البث عبر الشبكة لنسخة منتهية عند الاتصال، التجديد) |
| OFF-01..06 | دون إنترنت + طابور + مزامنة | ✅ | `src/service-worker.ts`, `src/lib/offline/outbox.ts`, `C/ConnectivityBar.svelte` | `offline.test.ts`، e2e (فتح التطبيق دون اتصال)، `tests/e2e/offline-quiz.e2e.ts` (QCM دون اتصال ⇐ طابور ⇐ مزامنة ⇐ نتيجة الخادم) |
| PLAT-01/02 | Web + PWA، الشعار وأيقونات كل المنصات من رسم المالك (D-051) | ✅ | `static/manifest.webmanifest`, `scripts/gen-icons.mjs` (`pnpm icons`), `docs/brand/logo-source.png`, `BrandLogo.svelte`, `src/lib/design/brand.ts` | `brand.test.ts`، e2e (`a11y`، `landing`) |
| PLAT-03/04 | Android + TV | 🟨 | `android/` (Capacitor 8، leanback، deep link)، `src/lib/platform/spatial-nav.ts` | APK debug مبني ✅؛ `tests/e2e/tv.e2e.ts` (واجهة 10 أقدام + D-pad + Enter/Back + المفاتيح في المتصفح) ✅؛ تجربة على الجهاز/المحاكي متبقية |
| PLAT-05 | Windows | ⛔ | `src-tauri/` | Rust + MSVC غير مثبتين على جهاز التطوير |
| A11Y-01 | إمكانية الوصول: تباين AA، أسماء العناصر، أهداف لمس 44px، RTL | ✅ | `src/lib/design/tokens.css` (D-035)، `C/ui/{Field,Input,Select,Textarea,ProgressBar,IconButton,Button,Segmented}.svelte`، `.touch` في `src/app.css` (D-036) | `tests/e2e/a11y.e2e.ts` (axe WCAG 2.2 AA على ~55 شاشة فاتح/داكن + أهداف اللمس 44px + التركيز المرئي بلوحة المفاتيح)، `tests/unit/tokens.test.ts`، تقليل الحركة (`a11y.e2e.ts`: لا حركة زخرفية لا نهائية مع التفضيل، مع تشغيل مرجعي دونه) |
| PERF-01 | حزمة الإنتاج: دون PGlite ولا حسابات تجريبية + JS أولي ≤ 250KB gzip | ✅ | `vite.config.ts` (`stubLocalOnly`)، `src/lib/dev/*`، `scripts/check-bundle.mjs`، `src/service-worker.ts` (دون `.woff` القديمة) | `tests/unit/check-bundle.test.ts`، `pnpm check:bundle --production` (201.2KB، 3.9MB؛ 2026-12-01) في CI و`pnpm release`، `tests/e2e/landing.e2e.ts` (بطل `/welcome` يُرسم مع أول رسم على هاتف 4G مُحاكى) |

## التحديثات والنشر
| ID | الميزة | الحالة | التنفيذ | الاختبارات |
|----|--------|--------|---------|-----------|
| UPD-01 | تحديث Windows | ⛔ | `src-tauri` updater, `src/lib/platform/updater.svelte.ts` | يتطلب بناء Windows + `pnpm keys:tauri` |
| UPD-02 | تحديث Android | 🟨 | `AppUpdaterPlugin.java`, `updater.svelte.ts`, `domain/version.ts` | `domain.test.ts` (manifests/قرارات)؛ اختبار على جهاز متبقٍ |
| UPD-03 | تحديث PWA | ✅ | `src/service-worker.ts`, `C/UpdatePrompt.svelte` | e2e (SW نشط) |
| UPD-04/05 | نشر موحد + تراجع | 🟨 | `scripts/release.mjs`, `scripts/rollback.mjs` | `release --dry --platforms web --target local` ✅ (zip + `stable-web.json` + فحص الأسرار والحزمة)؛ Android يتطلب keystore؛ النشر الفعلي يتطلب service role key |
