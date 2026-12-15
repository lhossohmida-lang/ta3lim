# SECURITY — الأمان

مبدأ أساسي: **الخادم هو الحَكَم**. الواجهة لا تحمي شيئاً؛ كل قرار صلاحية يُفرض في Postgres (RLS/RPC)
أو في Edge Function تتحقق من JWT. أي استدعاء مباشر للـ API دون صلاحية يجب أن يفشل (مختبر في `tests/db`).

## 1. المصادقة
- Supabase Auth: بريد + كلمة سر (≥ 8، فحص كلمات السر المسربة مفعل في لوحة Supabase)، Google OAuth، OTP للهاتف.
- رموز JWT قصيرة العمر (ساعة) + Refresh Token دوّار (Supabase rotation مفعل، reuse interval 10s).
- التخزين: الويب/PWA في `localStorage` (معزول بالأصل)؛ Android/Windows داخل WebView معزول للتطبيق.
- Deep links لـ OAuth: `app.t3lime://auth/callback` (Android) و`ta3lim://auth/callback` (Windows) مسجلة في قائمة Redirect URLs.
- استعادة الحساب: رابط إعادة تعيين صالح ساعة واحدة؛ لا كشف لوجود البريد («إن كان البريد مسجلاً سيصلك رابط»).
- Rate limits: إعدادات Supabase Auth (محاولات الدخول، OTP) + حدود في RPC الحساسة (الدفع: دفعة معلقة واحدة).

## 2. الصلاحيات
- الدور في `profiles.role`؛ trigger `profiles_guard` يمنع أي مستخدم غير المدير من تغيير `role`, `is_banned`, `phone_verified_at`.
- المستخدم المحظور (`is_banned`) يفشل في كل `private.*` (لا محتوى، لا رسائل).
- الأستاذ مقيد بمساحاته (`owns_space`) — لا يرى تلاميذ أو بيانات مواد غيره.
- الاشتراك محسوب في الخادم فقط؛ لا عمود «مشترك» قابل للكتابة.
- الأجهزة: `current_device_ok()` يربط `auth.jwt()->>'session_id'` بجهاز غير ملغى؛ إلغاء جهاز يحذف جلسته من `auth.sessions`.

## 3. حماية حساب المدير
- MFA TOTP إلزامي: `private.is_admin()` يتطلب `aal2` عند `admin_mfa_required = true` (الافتراضي في الإنتاج).
- أول مدير يُعين يدوياً عبر SQL موثق في `OPERATIONS.md` (لا واجهة لترقية الذات).
- كل عملية مدير تُسجل في `audit_log` (من، ماذا، متى، البيانات).
- لا توجد صلاحية «service role» في أي عميل؛ مفتاح service role في أسرار Edge Functions فقط.
- يُنصح ببريد مخصص للمدير مع Google Advanced Protection أو مفتاح أمان.

## 4. حماية بيانات التلاميذ (قاصرون غالباً)
- أقل بيانات ممكنة: الاسم، الهاتف (اختياري حتى الدفع)، المستوى، الولاية.
- الهاتف والبريد لا يظهران إلا للذات والمدير؛ الأستاذ يرى الاسم فقط.
- الألعاب: اسم مستعار وصورة رمزية فقط؛ `game_profiles` لا تحتوي أي بيانات شخصية.
- الدردشة: إعلان دائم بأن الإدارة قد تراجعها؛ حجب الروابط والأرقام لمنع التواصل خارج المنصة.
- حق الحذف: طلب حذف الحساب من الإعدادات ⇐ المدير ينفذه (التسلسل في `DATABASE_SCHEMA.md §5`).
- الوصولات والتسليمات في حاويات خاصة؛ الوصول عبر روابط موقعة قصيرة العمر (≤ ساعة).

## 5. حماية المحتوى (بصدق)
| الإجراء | الويب | iOS PWA | Android | Windows |
|---------|-------|---------|---------|---------|
| روابط موقعة قصيرة العمر | ✅ | ✅ | ✅ | ✅ |
| علامة مائية متحركة (معرف مختصر + الوقت) | ✅ | ✅ | ✅ | ✅ |
| منع التقاط الشاشة | ❌ غير ممكن | ❌ غير ممكن | ✅ `FLAG_SECURE` | ✅ `SetWindowDisplayAffinity` عبر Tauri `setContentProtected` |
| تحميل مشفر داخل التطبيق | ✅ IndexedDB + AES-GCM | ✅ (حدود تخزين Safari) | ✅ | ✅ |
| قفل عند انتهاء الرخصة | ✅ | ✅ | ✅ | ✅ |

**لا ندّعي حماية مطلقة**: من يملك الجهاز يستطيع دائماً تصوير الشاشة بكاميرا أخرى. الهدف: رفع الكلفة + تتبع التسريب بالعلامة المائية.
التشفير المحلي: مفتاح AES-GCM 256 مولّد على الجهاز كـ `CryptoKey` **غير قابل للتصدير** في IndexedDB؛ الملفات المنسوخة خارج التطبيق غير قابلة للقراءة.
الرخصة: `offline_licenses.expires_at` (افتراضياً 14 يوماً) — بعدها يجب الاتصال وإعادة التحقق من الاشتراك.

## 6. حماية API
- PostgREST يكشف `public` فقط؛ الدوال المساعدة في `private`.
- الجداول: RLS مفعّل على كل جدول في `public` (يختبره `tests/db/migrations.test.ts`)؛ للزائر `anon` صلاحية SELECT على الجداول لكن السياسات لا تعيد له إلا الإعدادات العامة والإصدارات النشطة (`identity.test.ts`، `content.test.ts`).
- الدوال (D-049، `0015_function_privileges.sql`): الزائر ينفّذ ثلاث دوال فقط — `server_time()`، `latest_release(text,text)`، `release_history(text,text)`؛ المسجَّل ينفّذ دوال API كلها عدا الداخلية (`run_scheduled_jobs`، `release_register`، `live_attach_stream`، نسخ `*_legacy`) التي تبقى لـ `service_role` والمالك. كل migration تنشئ أو تستبدل دالة في `public` تنتهي بـ `select private.apply_api_grants();`، و`migrations.test.ts` يقارن قائمة الزائر بالسماح حرفياً.
- كل دالة `SECURITY DEFINER` تضبط `set search_path = ''` وتستعمل أسماء مؤهلة لمنع اختطاف المسار.
- كل RPC تتحقق من `auth.uid()` والدور والمدخلات (أطوال، نطاقات، أنواع).
- Edge Functions: التحقق من JWT (`verify_jwt = true`) + التحقق من الدور من القاعدة، CORS مقيد بنطاقات التطبيق.
- Webhooks الواردة (مزود اللايف) موقعة بسر مشترك (`LIVE_WEBHOOK_SECRET`) ويُتحقق منها بـ HMAC بزمن ثابت.
- رفع الملفات: أنواع MIME مسموحة وحدود حجم لكل حاوية (`allowed_mime_types`, `file_size_limit`).

## 7. حماية الألعاب من الغش
- الأسئلة تولد في الخادم؛ الجواب في `game_rounds.answer` غير مقروء للعميل حتى `ends_at`.
- الوقت من الخادم: الإجابة بعد `ends_at` تُرفض؛ زمن أقل من 250ms يُعتبر آلياً ويُرفض.
- إجابة واحدة لكل جولة (PK)؛ النقاط تحسب في الخادم (صحة + سرعة).
- مباراة واحدة نشطة لكل لاعب؛ الطابور في الخادم.
- الترتيب الأسبوعي محسوب من `game_answers` الصحيحة فقط.

## 8. إدارة الأسرار
- لا أسرار في Git: `.gitignore` يشمل `.env*` (عدا `.env.example`)، `*.keystore`, `*.jks`, `*.key`, `google-services.json`, `src-tauri/*.key`.
- مفاتيح التوقيع (Android keystore، Tauri minisign) خارج المستودع في `%USERPROFILE%\.ta3lim\keys\` مع نسخة احتياطية مشفرة.
- قائمة كل سر ومكانه في `ENVIRONMENT_AND_SECRETS.md`.
- المفاتيح العامة بطبيعتها (Supabase publishable، Firebase web apiKey) ليست أسراراً لكنها تُقيّد:
  Firebase API key مقيد بحزمة `app.t3lime` + بصمة SHA-1 ونطاقات الويب في Google Cloud Console.

## 9. الاستجابة للحوادث
تسرب مفتاح ⇐ تدويره فوراً (الخطوات في `ENVIRONMENT_AND_SECRETS.md §4`) ⇐ مراجعة `audit_log` ⇐ إبطال الجلسات
(`auth.sessions`) للحسابات المتأثرة ⇐ توثيق الحادثة في `OPERATIONS.md`.

## 10. قائمة فحص قبل كل إصدار
- [ ] `pnpm test` (يشمل اختبارات RLS لكل دور) ناجح.
- [ ] لا `console.log` لبيانات حساسة؛ لا أسرار في `dist/` (`pnpm release` يفحص الأنماط).
- [ ] `admin_mfa_required = true` في الإنتاج.
- [ ] حدود الحجم وأنواع MIME مطبقة على الحاويات.
- [ ] Redirect URLs في Supabase تقتصر على نطاقات التطبيق.
