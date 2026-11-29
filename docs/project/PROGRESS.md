# PROGRESS — حالة المشروع الفعلية

آخر تحديث: 2026-11-29

## الحالة العامة
| المرحلة | الحالة |
|---------|--------|
| 0 — التحليل والتوثيق | ✅ مكتملة |
| 1 — الأساس | ✅ (قاعدة + مشغلات + مصادقة + أجهزة) |
| 2 — الأنظمة التعليمية | 🟨 واجهات التلميذ منجزة؛ واجهات الأستاذ قيد التنفيذ |
| 3 — الاشتراكات والإدارة | 🟨 القاعدة + واجهة الاشتراك منجزة؛ لوحة المدير قيد التنفيذ |
| 4 — التفاعل | 🟨 القاعدة + واجهات اللايف/الدردشة/الألعاب/البنك/البحث منجزة |
| 5 — الحماية والمنصات | 🟨 Web/PWA/دون اتصال ✅، Android APK مبني، TV مُتحقق في المتصفح؛ Windows محظور (Rust) |
| 6 — التحديثات والنشر | 🟨 السكربتات والـ manifests جاهزة؛ النشر الفعلي ينتظر مفاتيح Supabase |
| 7 — الاختبار النهائي | 🟨 e2e 20/20 (هاتف + حاسوب)؛ ينقص الاختبار على أجهزة حقيقية |

## ما اكتمل
- فحص البيئة: المجلد فارغ، المستودع البعيد فارغ. متوفر: Node 24، pnpm 11، Git، Android SDK (36) + JDK 21 (Android Studio JBR).
  غير متوفر: Rust/MSVC (بناء Windows)، Docker (Supabase local)، GitHub CLI.
- التوثيق الكامل في `docs/project/` + `CLAUDE.md`.

- قاعدة البيانات كاملة: 11 migration (هوية، محتوى، QCM/امتحانات/آجال، دفع، لايف، دردشة، ألعاب، بنك/بحث/AI/رخص/إصدارات، لوحات، Storage/Realtime/cron) + seed تجريبي.
- اختبارات DB على PGlite: 46 اختباراً ناجحاً (RLS، حد الأجهزة، QCM، الآجال، الدفع، اللايف، الدردشة، الألعاب ومنع الغش، seed).
- التطبيق: SvelteKit 3 SPA، مشغل محلي PGlite يعمل في المتصفح بنفس migrations، مشغل Supabase، المصادقة، الأجهزة، MFA، الرئيسية، المواد، واجهة الأستاذ، الدرس (فيديو HLS/MP4 + PDF + صور + ملفات + علامة مائية + تقدم + تحميل مشفر)، QCM، الامتحان الورقي (تصوير + طابور دون اتصال)، عرض التصحيح، الآجال، اللايف (مشغل + دردشة + إشراف + مفاتيح البث)، الدردشة، الألعاب (طابور، شبح، جولات، ترتيب)، البنك، البحث، الإشعارات، التحميلات، الإعدادات، الاشتراك والدفع.
- `pnpm check`: 0 أخطاء.

- واجهات الأستاذ والمدير كاملة (محرر الدرس، رفع TUS قابل للاستئناف، منشئ QCM، التصحيح فوق الصور + ملاحظة صوتية، اللايف، الإحصائيات، AI، المحذوفات، المتأخرون؛ لوحة المدير بكل المؤشرات والصفحات).
- Edge Functions: `ai-assistant` (OpenRouter)، `push-dispatch` (FCM v1)، `live-provider` (Cloudflare Stream + webhook موقّع).
- Android: مشروع Capacitor + plugins أصلية (AppUpdater: تنزيل مستأنف + SHA-256 + تحقق الشهادة + مثبت النظام؛ SecureScreen: FLAG_SECURE) + TV leanback + deep link. **APK debug مبني بنجاح** (Gradle 9.3.1 المحلي لأن github.com محجوب).
- Windows: مشروع Tauri 2 (updater موقّع، deep link، single instance، contentProtected) — لم يُبنَ (Rust/MSVC غير مثبتين).
- السكربتات: `db-push`, `db-backup`, `keys:android`, `keys:tauri`, `release`, `rollback`, `lint-rtl`, `gradle`, `icons`.
- `pnpm verify` ناجح: typecheck 0 أخطاء، lint + RTL lint ناجح، 65 اختباراً ناجحاً (46 DB + 19 وحدة).

## اكتمل في الجلسة الثانية (2026-11-29)
- e2e Playwright: 10 سيناريوهات × (حاسوب 1366 + هاتف 390) = **20/20 ناجحة** — التلميذ (الرئيسية، QCM، فيديو + علامة مائية)، المجاني (قفل المحتوى، تعليمات الدفع)، المدير (MFA + قبول وصل ⇐ تفعيل اشتراك + إشعار)، الأستاذ (فصل + درس QCM)، حراسة المسارات، الألعاب ضد الشبح، فتح التطبيق دون اتصال، تبديل الفرنسية/RTL.
- إصلاحات اكتشفتها e2e: تحديث SW الأول كان يعيد تحميل الصفحة؛ precache يتحمل الملفات المفقودة ولا يخزن إلا 200؛ متانة PGlite المحلي (D-030)؛ المشغل المحلي دون pg_trgm (D-029)؛ خادم ثابت للاختبار (`scripts/serve-static.mjs`).
- CI: `.github/workflows/ci.yml` (verify + e2e).
- README جذري، FEATURES.md محدث، قرارات D-026..D-031.
- الدفع إلى GitHub يعمل الآن.

## اكتمل في الجلسة الثالثة (2026-11-29)
- حزمة الإنتاج نظيفة (D-032، D-034): plugin `stubLocalOnly` في `vite.config.ts` يستبدل المشغل المحلي و`src/lib/dev/*` بوحدات فارغة في بناء Supabase ⇐ `build/` من 21MB إلى 3.8MB، لا PGlite ولا seed ولا كلمة سر الحسابات التجريبية. JS الأولي 195KB gzip (≤ 250KB): الهيكل 110 + supabase-js 71 + `/home` 14؛ hls.js (174KB) وpdf.js (129KB) كسولان.
- لوحة الحسابات التجريبية في صفحة الدخول انتقلت إلى `src/lib/dev/DemoAccounts.svelte`؛ نص `auth.demoHint` لم يعد يحتوي بيانات الدخول.
- `scripts/check-bundle.mjs` (`pnpm check:bundle --production`): يفشل إن شُحنت PGlite أو الحسابات التجريبية أو تجاوز JS الأولي الميزانية؛ مُدمج في CI وفي `pnpm release`؛ 4 اختبارات وحدة على بناء مصغر.
- Service Worker لا يخزن ملفات `.woff` القديمة (كل متصفح يدعم SW يدعم woff2).
- `pnpm release -- --dry --platforms web --target local` ✅: `release-out/1.0.0/web-1.0.0.zip` (1.7MB) + `stable-web.json`، فحص الأسرار والحزمة ناجحان.
- إصلاح وثائق: تعليق `playwright.config.ts` وقرار D-033 (الخادم الثابت بدل `vite preview`).
- **إمكانية الوصول** (D-035، D-036): axe-core كشف مخالفات حقيقية (تباين التلميحات 2.9–3.3:1، شارة الذهب 2.2:1، شريط تقدم دون اسم، أزرار أيقونات تخفي عدد الشارة، رابط أيقونة دون اسم، قائمة منسدلة وحقل ملف دون تسمية، رابط داخل نص يتميز باللون فقط) — كلها أُصلحت:
  لوحة ألوان AA في السمتين (+ `--c-accent-text`)؛ `label` إلزامي في `Input/Select/Textarea/ProgressBar` (+ `hideLabel`)؛ `IconButton` يُسمّى من محتواه؛ روابط النص مسطرة؛ منطقة لمس `.touch` (44px) لـ `Button sm` والمقاطع والروابط الصغيرة.
  اختبارات: `tests/e2e/a11y.e2e.ts` (axe WCAG 2.2 A/AA على 24 شاشة لكل الأدوار، فاتح + داكن، حاسوب + هاتف؛ فحص أهداف اللمس ≥ 44px على الهاتف — تأكدت أنه يفشل عند إزالة مناطق اللمس) و`tests/unit/tokens.test.ts` (يفشل على اللوحة القديمة).
- CI يشغل e2e على الحاسوب والهاتف.
- توسيع axe إلى ~55 شاشة (كل مسارات التلميذ والأستاذ والمدير) مع انتظار استقرار DOM قبل الفحص؛ إصلاحات إضافية: تباين وقت الرسائل في فقاعة الدردشة، حقول الملفات المخفية (`tabindex=-1 aria-hidden`)، المقاطع 38px لتبقى منطقة اللمس داخل الحاوية، حلقة تركيز لحقلي البحث (`:has(input:focus-visible)`)، استثناء العلامة المائية (نص أمني عرضي `aria-hidden`) من فحص التباين.
- فحص التركيز بلوحة المفاتيح (Tab عبر 7 شاشات): كل عنصر مُركّز ظاهر ويتغير مظهره؛ تأكدت أنه يفشل عند إزالة حلقة التركيز.
- **التلفاز** (`tests/e2e/tv.e2e.ts`): الاختبار كشف أن التركيز الأولي كان مؤقتاً واحداً (300ms) ينتهي أثناء شاشة الإقلاع فلا يعمل جهاز التحكم حتى أول ضغطة، وأن التركيز يضيع بعد كل تنقل. الإصلاح: `focusScreen()` يعيد المحاولة حتى ظهور عناصر الشاشة (≤ 10 ث) ويُستدعى بعد كل تنقل (`afterNavigate`)؛ أول سهم دون تركيز يذهب لأول عنصر في المحتوى؛ التنقل المكاني يتجاهل العناصر الوكيلة (`tabindex=-1`، `aria-hidden`، `inert`) ويقيس المفاتيح بصندوق `<label>`. الاختبار: خط 135%، تركيز ظاهر على عناصر حقيقية، سهم يسار/أسفل، Enter يفتح المادة، Back يرجع، مفاتيح الإشعارات قابلة للتبديل بالـ D-pad.

## متبقٍ
1. اختبار APK على جهاز/محاكي Android حقيقي (لا توجد system images على هذا الجهاز) + Android TV.
2. بناء Windows (تثبيت Rust + Visual Studio Build Tools) ثم `pnpm keys:tauri` و`pnpm tauri:build`.
3. تطبيق migrations على Supabase (`pnpm db:push`) ثم تجربة المشغل الحقيقي (`PUBLIC_BACKEND=supabase`).
4. مفاتيح الخدمات الخارجية (الجدول أدناه) لتفعيل Push وAI والبث الحقيقي وGoogle وOTP.
5. إصدار أول عبر `pnpm release` (يتطلب keystore + service role key).

## الأخطاء المعروفة
- الدفع إلى GitHub يعمل منذ الجلسة الثانية. Gradle wrapper يبقى على 9.3.1 المخزن محلياً (D-027).
- بناء Windows يتطلب تثبيت Rust + Visual Studio Build Tools.

## ينتظر من المالك (لا يوقف العمل)
| المطلوب | أين يوضع | لماذا |
|---------|---------|------|
| رابط قاعدة Supabase (Session Pooler مع كلمة السر) | `.env.local` ⇐ `SUPABASE_DB_URL` | `pnpm db:push` |
| مفتاح service role | `.env.local` ⇐ `SUPABASE_SERVICE_ROLE_KEY` | `pnpm release` |
| مفتاح OpenRouter | `npx supabase secrets set OPENROUTER_API_KEY=…` | الذكاء الاصطناعي الحقيقي |
| Firebase service account JSON + VAPID key | Edge secret `FCM_SERVICE_ACCOUNT_JSON` + `.env.local` ⇐ `PUBLIC_FIREBASE_VAPID_KEY` | الإشعارات الفورية |
| حساب Cloudflare Stream | Edge secrets `CF_ACCOUNT_ID`, `CF_STREAM_TOKEN`, `CF_STREAM_CUSTOMER_CODE`, `LIVE_WEBHOOK_SECRET` | البث الحقيقي |

## سجل الاختبارات
| التاريخ | الأمر | النتيجة |
|---------|-------|---------|
| 2026-11-29 | `pnpm verify` | ✅ check 0 أخطاء · lint ✅ · 65/65 اختبار |
| 2026-11-29 | `node scripts/gradle.mjs assembleDebug` | ✅ app-debug.apk (13.8 MB) |
| 2026-11-29 | `pnpm build` | ✅ build/ (SPA + SW + manifest) |
| 2026-11-29 | `pnpm test:e2e` | ✅ 20/20 (desktop + mobile) |
| 2026-11-29 | `pnpm verify` | ✅ 0 أخطاء · 0 تحذيرات · 65/65 |
| 2026-11-29 | `PUBLIC_BACKEND=supabase pnpm build` + `pnpm check:bundle --production` | ✅ 3.8MB، JS أولي 195KB gzip، دون PGlite/حسابات تجريبية |
| 2026-11-29 | `pnpm release -- --dry --platforms web --target local --skip-verify` | ✅ web-1.0.0.zip (1.7MB) + stable-web.json |
| 2026-11-29 | `pnpm test:e2e` (مع الوصول) | ✅ 33 ناجحة + 1 متخطاة عمداً (فحص اللمس للهاتف فقط) |
| 2026-11-29 | `pnpm verify` | ✅ 0 أخطاء · 0 تحذيرات · 74/74 (46 DB + 28 وحدة) |
| 2026-11-29 | `pnpm test:e2e` (axe ~55 شاشة + لمس + تركيز) | ✅ 34 ناجحة + 2 متخطاة عمداً (9.7 دقيقة) |
| 2026-11-29 | `pnpm verify` | ✅ 0 أخطاء · 0 تحذيرات · 74/74 |
| 2026-11-29 | `pnpm test:e2e` (+ التلفاز) | ✅ 36 ناجحة + 4 متخطاة عمداً (9.9 دقيقة) |
| 2026-11-29 | `pnpm verify` | ✅ 0 أخطاء · 0 تحذيرات · 74/74 |

## الخطوة التالية المحددة
عند توفر `SUPABASE_DB_URL` في `.env.local`: `pnpm db:push -- --dry` ثم `pnpm db:push`، ثم تشغيل التطبيق بـ `PUBLIC_BACKEND=supabase` والتحقق من تسجيل الدخول والرئيسية.
قبل ذلك (لا يحتاج مفاتيح): (1) مراجعة نصوص i18n الفرنسية الناقصة (تعود حالياً للعربية) — اختبار وحدة يقارن مفاتيح `fr` بـ `ar` ويحدد المسموح بغيابه؛ (2) Lighthouse على بناء الإنتاج (أول عرض < 2.5 ثانية على 4G)؛ (3) تجربة التحميل المشفر دون اتصال من البداية للنهاية في e2e (تنزيل درس ⇐ قطع الشبكة ⇐ تشغيله).
محظور على المالك: keystore Android (`pnpm keys:android`) لتجربة `release --dry --platforms android`، وRust + MSVC لبناء Windows.
