# TESTING STRATEGY — استراتيجية الاختبار

قاعدة: الاختبار يتحقق من سلوك حقيقي ويفشل إن تعطلت الوظيفة. ممنوع الاختبارات «الناجحة دائماً».
لا يُعلن نجاح اختبار لم يُشغّل. النتائج تُسجل في `PROGRESS.md`.

## 1. الطبقات
| الطبقة | الأداة | المكان | ما تغطيه |
|--------|-------|-------|----------|
| Typecheck | `svelte-check` + TS strict | `pnpm check` | الأنواع في كل الملفات |
| Lint | ESLint (+ قاعدة منع `left/right` في CSS عبر stylelint-like فحص) | `pnpm lint` | الجودة، RTL |
| الوحدة | Vitest | `tests/unit/` | `src/lib/domain/*` (آجال، اشتراك، فلترة، إصدارات، manifest)، التشفير، الطابور، i18n |
| قاعدة البيانات / التكامل | Vitest + **PGlite** | `tests/db/` | تطبيق كل migrations على Postgres حقيقي (WASM)، ثم اختبار RLS وRPC لكل دور |
| الواجهات (E2E) | Playwright + المشغل المحلي على `build/` عبر `scripts/serve-static.mjs` (Chrome المثبت) | `tests/e2e/` | تدفقات كل دور على 390×844 و1366×800، RTL، دون اتصال |
| الأمان | `tests/db/rls.test.ts` + `tests/db/security.test.ts` | — | استدعاء كل جدول/RPC بدور غير مصرح ⇐ يجب الرفض |
| التلفاز (D-pad) | Playwright بـ `?tv=1` على 1280×720 | `tests/e2e/tv.e2e.ts` | خط 135%، تركيز تلقائي، الأسهم تنقل تركيزاً ظاهراً بين عناصر حقيقية، Enter يفتح، Back يرجع، المفاتيح قابلة للوصول |
| الوصول (a11y) | axe-core عبر Playwright (`@axe-core/playwright`) + فحص أهداف اللمس + اختبار تباين الرموز | `tests/e2e/a11y.e2e.ts`, `tests/unit/tokens.test.ts` | WCAG 2.2 A/AA (التباين، الأسماء، الأدوار، حجم الهدف، `lang`/`dir`) لـ ~55 شاشة (كل مسارات التلميذ والأستاذ والمدير والصفحات العامة)، فاتح وداكن، حاسوب وهاتف؛ أهداف لمس ≥ 44px على الهاتف؛ تركيز لوحة المفاتيح مرئي دائماً (Tab عبر الشاشات)؛ كل ألوان النص ≥ 4.5:1 في السمتين. يفشل على المخالفات الجسيمة/الحرجة |
| دون إنترنت | Playwright `context.setOffline(true)` + `tests/unit/outbox.test.ts` | — | فتح التطبيق، المحتوى المحمل، الطابور، المزامنة |
| الأداء والحزمة | `pnpm check:bundle --production` بعد بناء الإنتاج (CI + `pnpm release`) + Lighthouse (يدوي) | `scripts/check-bundle.mjs`, `tests/unit/check-bundle.test.ts` | JS أولي ≤ 250KB gzip، لا PGlite ولا حسابات تجريبية في الإنتاج |

## 2. حزمة PGlite (`tests/db/harness.ts`)
1. تنشئ قاعدة PGlite جديدة لكل ملف اختبار.
2. تحاكي Supabase: الأدوار `anon`, `authenticated`, `service_role`؛ `auth.users`, `auth.sessions`, `auth.uid()`, `auth.jwt()`؛
   `storage.buckets`, `storage.objects`, `storage.foldername()`.
3. تطبق `supabase/migrations/*.sql` بالترتيب (نفس ملفات الإنتاج).
4. `as(user, fn)` ينفذ داخل معاملة بـ `SET LOCAL ROLE authenticated` و`request.jwt.claims` (sub, session_id, aal).
5. مصانع: `createUser(role)`, `subscribe(user)`, `createLesson(...)`.

## 3. مصفوفة الصلاحيات (يجب اختبار كل خلية)
| العملية | مجهول | غير مشترك | مشترك | أستاذ (مساحته) | أستاذ (غيره) | مدير |
|---------|-------|-----------|-------|----------------|--------------|------|
| قراءة فهرس المواد | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| قراءة أصول الدرس | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ |
| قراءة `quiz_options.is_correct` | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| تعديل درس | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| مراجعة دفعة | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (aal2) |
| إرسال رسالة دردشة | ❌ | ❌ | ✅ | ✅ | — | ✅ |
| لعب الألعاب | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| تغيير الدور | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## 4. سيناريوهات E2E الإلزامية
1. تسجيل تلميذ جديد ⇐ اختيار المواد ⇐ الرئيسية مقفلة ⇐ لعب مباراة ضد الشبح ⇐ دعوة الاشتراك.
2. رفع وصل ⇐ المدير يقبل ⇐ التلميذ يرى المحتوى مفتوحاً.
3. أستاذ ينشئ فصلاً ودرس QCM بأجل ⇐ تلميذ يحل ⇐ النتيجة والشرح.
4. امتحان ورقي ⇐ تسليم صور ⇐ تصحيح فوق الصورة + نقطة ⇐ التلميذ يرى التصحيح.
5. تجاوز الأجل ⇐ بطاقة المادة حمراء ⇐ قائمة المتأخرين عند الأستاذ.
6. لايف: جدولة ⇐ بدء (mock) ⇐ دردشة + تثبيت + وضع بطيء.
7. دون اتصال: فتح التطبيق، حل QCM، العودة ⇐ المزامنة.
8. الجهاز الرابع ⇐ شاشة الحد ⇐ إخراج جهاز ⇐ الدخول.

## 5. على الأجهزة (يدوي، قائمة في `OPERATIONS.md`)
Android (محاكي API 34 + جهاز حقيقي)، Android TV (محاكي TV)، Windows 10/11، iPhone Safari (PWA)، Chrome/Firefox/Edge.

## 6. CI
`pnpm verify` = `check` + `lint` + `test`. يُشغّل قبل كل commit يغلق مهمة، وفي GitHub Actions (`.github/workflows/ci.yml`).
