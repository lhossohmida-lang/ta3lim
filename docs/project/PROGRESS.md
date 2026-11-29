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
| 5 — الحماية والمنصات | ⬜ |
| 6 — التحديثات والنشر | ⬜ |
| 7 — الاختبار النهائي | ⬜ |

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

## لم يبدأ / متبقٍ
1. اختبارات e2e (Playwright) لسيناريوهات `TESTING_STRATEGY.md §4`.
2. تحديث `FEATURES.md` (الحالات ⇐ ✅/🔑) و`DECISIONS.md` (D-026 fallback index.html، D-027 Gradle محلي، D-028 ESLint غير type-aware).
3. فحص بصري للشاشات في المتصفح (أستاذ/مدير/هاتف/TV `?tv=1`).
4. تطبيق migrations على Supabase (`pnpm db:push`) — ينتظر `SUPABASE_DB_URL`.
5. بناء APK release (`pnpm keys:android` ثم `pnpm android:build`).
6. دفع الـ commits إلى GitHub عند توفر الاتصال (`git push -u origin main`).

## الأخطاء المعروفة
- github.com غير قابل للوصول من هذه الشبكة (المنفذ 443): الدفع إلى GitHub وتنزيل Gradle من GitHub يفشلان. الحل المؤقت: Gradle 9.3.1 المخزن محلياً.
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

## الخطوة التالية المحددة
كتابة `tests/e2e/*.e2e.ts` (Playwright، المشغل المحلي) لسيناريوهات التلميذ/الأستاذ/المدير، ثم تحديث FEATURES.md وDECISIONS.md، ثم فحص الشاشات بصرياً.
