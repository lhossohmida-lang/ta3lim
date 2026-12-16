# SYSTEM ARCHITECTURE — المعمارية الكاملة

## 1. نظرة عامة

```
             ┌─ تطبيق واحد: SvelteKit 3 + Svelte 5 + TypeScript (SPA + prerender /welcome) ─┐
             │  routes/ (الشاشات)  ·  lib/components (نظام التصميم)  ·  lib/services (المنطق)  │
             │  lib/offline (Dexie + تشفير + طابور)  ·  lib/platform (قدرات كل منصة)          │
             └───────┬──────────────┬──────────────┬──────────────┬───────────────┬────────┘
                     │              │              │              │               │
                 Web/PWA      Android (Capacitor 8)  Android TV     Windows (Tauri 2)  iOS PWA
                 Service      + AppUpdater plugin    (نفس APK +     + updater plugin   (Safari
                 Worker       + FLAG_SECURE          leanback)      + content protect)  standalone)
                     └──────────────┴──────────────┴──────┬───────┴───────────────┘
                                                          │ HTTPS / WSS
                         ┌────────────────────────────────┴──────────────────────────────┐
                         │                      Supabase (مشروع واحد)                    │
                         │  Auth (Email, Google, Phone OTP, MFA TOTP)                    │
                         │  Postgres: جداول + RLS + RPC (public) + helpers (private)     │
                         │  Storage: lesson-content, receipts, submissions, chat-images, │
                         │           voice-notes, exam-bank, avatars, teacher-media,     │
                         │           releases (عام)                                       │
                         │  Realtime: messages, live_messages, game_*, notifications      │
                         │  Edge Functions: ai-assistant, push-dispatch, live-provider   │
                         │  pg_cron: run_scheduled_jobs() كل 5 دقائق                     │
                         └──────┬──────────────────┬──────────────────┬──────────────────┘
                                │                  │                  │
                           OpenRouter (AI)    FCM (Push)     Cloudflare Stream (Live RTMPS→HLS)
```

قاعدة ذهبية: **قاعدة بيانات واحدة وخدمات مشتركة**؛ المستخدم يرى نفس بياناته على كل الأجهزة.

تتدرج migrations حتى `0016_rls_performance.sql`: `0013` يقفل عمليات وبيانات الألعاب على دور التلميذ، و`0014` يضيف ملخصات الأستاذ والمدير من PostgreSQL مع صلاحيات RPC مستقلة، و`0015` يحصر ما ينفّذه الزائر في ثلاث دوال (D-049)، و`0016` يجعل سياسات RLS تحسب `auth.uid()` ودوال الدور مرة لكل جملة، بسياسة إذن واحدة لكل عملية وفهرس لكل مفتاح أجنبي (D-050). التنقل والمسارات في `routing.ts` و`AppShell.svelte` منفصلة حسب الدور؛ حارس العميل يحسن التوجيه بينما RLS/RPC هو حد الصلاحية الفعلي.

العرض: التطبيق SPA مع `index.html` كـ fallback للويب والمنصات الأصلية؛ `/welcome` تُعرض وتُولّد مسبقاً، والجذر `/` يعرض hero ثابتاً من `app.html` إلى أن تترطب SPA ثم تزيله (`D-041`). بقية الشاشات تظل على مسار SPA.

## 2. هيكل المستودع

```
ta3lime/
├─ CLAUDE.md                     تعليمات دائمة
├─ docs/project/                 التوثيق (المرجع)
├─ src/
│  ├─ app.html · app.css · app.d.ts · service-worker.ts
│  ├─ lib/
│  │  ├─ config.ts               قراءة متغيرات PUBLIC_*
│  │  ├─ design/tokens.css       رموز التصميم
│  │  ├─ i18n/                   ar.ts · fr.ts · index.ts (t())
│  │  ├─ components/ui/          Button, Card, Input, Sheet, Tabs, Badge, Avatar, Skeleton, Toast…
│  │  ├─ components/             VideoPlayer, PdfViewer, QuizRunner, Annotator, Uploader, LiveCircles…
│  │  ├─ domain/                 منطق نقي قابل للاختبار (آجال، اشتراك، فلترة الدردشة، إصدارات…)
│  │  ├─ services/
│  │  │  ├─ driver/types.ts      واجهات Db, Auth, Files, Realtime, Functions
│  │  │  ├─ driver/supabase/     تنفيذ الإنتاج (supabase-js)
│  │  │  ├─ driver/local/        PGlite في المتصفح + نفس migrations + seed تجريبي
│  │  │  └─ *.ts                 catalog, lessons, quizzes, exams, payments, live, chat, games…
│  │  ├─ offline/                Dexie DB, طابور المزامنة, التحميل المشفر, الرخص
│  │  ├─ platform/               كشف المنصة, منع الالتقاط, التحديث, الإشعارات الأصلية
│  │  └─ stores/                 session, connectivity, theme, toasts (*.svelte.ts)
│  └─ routes/                    الشاشات (انظر §6)
├─ static/                       manifest.webmanifest, icons + brand (يولّدهما `pnpm icons` من docs/brand، D-051)
├─ supabase/
│  ├─ migrations/NNNN_*.sql      المخطط + RLS + RPC (append-only)
│  ├─ seed/dev_seed.sql          بيانات تجريبية (للتطوير فقط)
│  └─ functions/                 Edge Functions (Deno)
├─ android/                      مشروع Capacitor (+ plugin AppUpdater, leanback)
├─ src-tauri/                    مشروع Tauri 2 (+ updater)
├─ scripts/                      release.mjs, db-push.mjs, rollback.mjs, gen-keys…
└─ tests/                        unit/, db/ (PGlite), e2e/ (Playwright)
```

## 3. طبقة الخدمات والمشغلات (Drivers)

```
Screen (.svelte) ──> services/lessons.ts ──> driver.db.select / rpc ──┬─> supabase-js  (production)
                                                                      └─> PGlite local (dev/demo/tests)
```

- `Db`: `select(table, query)`, `insert`, `update`, `remove`, `rpc(fn, args)` — كل الاستعلامات تخضع لـ RLS.
- `Auth`: signUp, signIn, signInWithGoogle, signOut, resetPassword, updatePassword, phone OTP, MFA، `onChange`.
- `Files`: `upload(bucket, path, file, {onProgress, resumable})`, `signedUrl`, `download`, `remove`.
- `Realtime`: `watch(channel, tables, filter, cb)` ⇐ إشعار بتغيير ثم يعيد المستمع جلب البيانات.
- `Functions`: `invoke(name, body)` للـ Edge Functions.

المشغل المحلي (`local`) يشغّل **نفس ملفات migrations** في PGlite (Postgres WASM) داخل المتصفح،
ويحاكي `auth.uid()` و`auth.jwt()` عبر `set_config('request.jwt.claims')` و`SET ROLE authenticated`.
النتيجة: قواعد العمل والصلاحيات واحدة في التطوير والإنتاج، ويمكن تجربة التطبيق كاملاً دون أي مفتاح.
بناء الإنتاج (`PUBLIC_BACKEND=supabase`) لا يحتوي المشغل المحلي ولا `src/lib/dev/*` ولا seed التجريبي: plugin في `vite.config.ts` يستبدلها بوحدات فارغة (D-032، D-034).

## 4. تدفقات البيانات الأساسية

### 4.1 الدخول وتسجيل الجهاز
1. `auth.signIn` ⇐ JWT يحمل `sub`, `session_id`, `aal`.
2. `rpc('register_device', {device_id, platform, name})` ⇐ الخادم يربط `session_id` بالجهاز.
3. إذا كان للمستخدم 3 أجهزة نشطة ⇐ خطأ `DEVICE_LIMIT` + قائمة الأجهزة ⇐ شاشة اختيار جهاز للإخراج.
4. `private.current_device_ok()` يتحقق أن `session_id` الحالي غير ملغى؛ تستعمله سياسات المحتوى.
5. إخراج جهاز: `rpc('revoke_device')` يضع `revoked_at` ويحذف صف `auth.sessions` ⇐ رمز التحديث يفشل.

### 4.2 مشاهدة درس
`lessons.get(id)` ⇐ RLS (`private.can_access_lesson`) ⇐ `files.signedUrl('lesson-content', path, 3600)`
(سياسة storage تعيد فحص نفس الشرط) ⇐ المشغل + علامة مائية ⇐ `rpc('save_progress')` كل 10 ثوانٍ
(يأخذ الخادم أكبر موضع/نسبة) ⇐ `completed_at` عند 90%.

### 4.3 QCM
`rpc('quiz_start', {lesson_id})` يعيد الأسئلة والخيارات **دون** `is_correct` + `attempt_id` + `deadline`.
`rpc('quiz_submit', {attempt_id, answers, client_id})` يصحح في الخادم ويعيد النتيجة + الشرح + الصحيح.
دون اتصال: الإجابات تحفظ في Dexie (`outbox`) وتُرسل عند الاتصال بنفس `client_id` (idempotent).

### 4.4 امتحان ورقي
التلميذ يلتقط الصور ⇐ رفع إلى `submissions/{uid}/{submission_id}/n.jpg` ⇐ `rpc('exam_submit')`
⇐ الأستاذ يفتح `/teacher/grading/[id]` ⇐ يرسم فوق الصورة (Annotator: طبقة SVG/JSON) + نقطة + ملاحظة + صوت
⇐ `rpc('exam_grade')` ⇐ إشعار للتلميذ.

### 4.5 الدفع
رفع الوصل إلى `receipts/{uid}/...` (SHA-256 محسوب في العميل ويُعاد التحقق منه عند المراجعة)
⇐ `rpc('payment_submit', {amount, receipt_path, receipt_sha256, transaction_ref})` (فريد ⇐ منع التكرار)
⇐ المدير `rpc('payment_review', {id, approve, reason})` ⇐ عند القبول: اشتراك جديد أو تمديد من
`greatest(now(), ends_at)` بـ 365 يوماً ⇐ إشعار.

### 4.6 اللايف
الأستاذ يجدول ⇐ `functions.invoke('live-provider', {action:'create'})` ينشئ Live Input في المزود
ويخزن `ingest_url` و`stream_key` في `live_ingest` (للأستاذ فقط) ⇐ الأستاذ يبث من OBS/Larix
⇐ Webhook من المزود ⇐ الحالة `live` ⇐ إشعارات ⇐ التلاميذ يشاهدون HLS ⇐ الدردشة عبر جدول
`live_messages` + Realtime (trigger يفرض الكتم والوضع البطيء) ⇐ عند الانتهاء: webhook التسجيل
⇐ `rpc('live_to_replay')` ينشئ درس فيديو.

### 4.7 الألعاب
`rpc('game_queue_join', {game_type})` ⇐ إن وُجد لاعب في الطابور: مباراة `active` لكليهما؛
وإلا بعد 10 ثوانٍ `rpc('game_start_ghost')` ⇐ مباراة ضد تسجيل مباراة سابقة.
كل جولة: `rpc('game_round', {match_id})` يعيد السؤال دون الجواب ومع `ends_at` من الخادم؛
`rpc('game_answer', {match_id, round, answer})` يتحقق من الوقت والتكرار ويحسب النقاط؛
Realtime على `game_match_players` لعرض نقاط الخصم.

### 4.8 الإشعارات
أي حدث في الخادم ⇐ `private.notify(user, type, title, body, data)` يحترم التفضيلات ويدرج في
`notifications` ⇐ Database Webhook ⇐ Edge Function `push-dispatch` ⇐ FCM (Android + Web).
`run_scheduled_jobs()` (pg_cron كل 5 دقائق) يولد: تنبيهات الآجال، اللايفات القريبة، تذكيرات التجديد.

### 4.9 الذكاء الاصطناعي
العميل ⇐ `functions.invoke('ai-assistant', {question})` ⇐ التحقق من JWT والدور
⇐ `rpc('ai_context')` بهوية المستخدم (يفرض النطاق: الأستاذ = مواده) ⇐ OpenRouter ⇐ الجواب يحفظ في `ai_messages`.

### 4.10 العمل دون إنترنت والمزامنة
- Dexie: `downloads` (Blobs مشفرة)، `licenses`، `outbox` (عمليات معلقة)، `cache` (آخر استجابات).
- `outbox` يُفرّغ عند `online` وعند فتح التطبيق، بالترتيب، مع إعادة المحاولة التصاعدية.
- كل عملية تحمل `client_id` (UUID) ⇐ الخادم يتجاهل التكرار (قيود UNIQUE).
- التعارض: التقدم = الأكبر؛ التسليمات = الأولى تفوز؛ الخادم يرفض ما بعد الإغلاق ويعيد السبب.

## 5. الاتصال بين الهاتف والحاسوب والتلفاز

لا اتصال مباشر بين الأجهزة؛ كلها تتزامن عبر Supabase:
- التقدم والإكمال: `lesson_progress` (يستأنف على أي جهاز).
- الإشعارات وحالة القراءة: `notifications`.
- إدارة الأجهزة: كل جهاز يرى الأجهزة الأخرى ويستطيع إخراجها.
- Realtime يحدّث الشاشات المفتوحة فوراً (رسائل، لايف، ألعاب).

## 6. خريطة الشاشات (routes)

| المسار | الدور | الوصف |
|--------|-------|-------|
| `/welcome`, `/login`, `/register`, `/recover`, `/reset-password`, `/verify-phone`, `/mfa` | عام | المصادقة |
| `/devices/limit` | مستخدم | اختيار جهاز للإخراج عند تجاوز الحد |
| `/home` | تلميذ | دوائر اللايف، المواد (حمراء عند التأخر)، أكمل المشاهدة، توصيات |
| `/subjects/[id]` · `/spaces/[id]` · `/lessons/[id]` | تلميذ | المادة ⇐ الأستاذ ⇐ الفصول والدروس ⇐ العارض |
| `/lessons/[id]/quiz` · `/lessons/[id]/submit` | تلميذ | QCM · تسليم امتحان ورقي |
| `/deadlines` | تلميذ | الآجال القادمة والمتأخرة |
| `/live` · `/live/[id]` | مستخدم مسجل | قائمة اللايفات · المشغل والدردشة |
| `/chat` · `/chat/[id]` | تلميذ/أستاذ | الطلبات والمحادثات |
| `/games` · `/games/play/[type]` · `/games/leaderboard` · `/games/profile` | تلميذ | اللعب؛ RPC وسياسات RLS ترفض الأستاذ والمدير |
| `/bank` · `/bank/[id]` | تلميذ | بنك BAC/BEM |
| `/search` · `/notifications` · `/downloads` | مستخدم | البحث · الإشعارات · التحميلات |
| `/subscription` | تلميذ | الخطة، RIP، رفع الوصل، السجل |
| `/settings` (+ `/settings/devices`, `/settings/notifications`, `/settings/security`, `/settings/about`) | مستخدم | الإعدادات |
| `/teacher` (+ `spaces/[id]`, `lessons/[id]`, `grading`, `grading/[id]`, `live`, `stats`, `ai`, `trash`) | أستاذ | لوحة إنتاجية وأدوات التدريس والتصحيح |
| `/admin` (+ `subjects`, `teachers`, `teachers/stats`, `spaces/[id]`, `lessons/[id]`, `users`, `payments`, `subscriptions`, `chats`, `late`, `broadcast`, `games`, `bank`, `settings`, `releases`, `ai`, `audit`) | مدير | لوحة إدارة مستقلة، تعديل المحتوى، وإدارة المنصة |

التنقل والواجهات الأساسية مفصولة بالدور: التلميذ يرى التعلم والألعاب؛ الأستاذ يرى التدريس والتصحيح؛ المدير يرى إدارة المستخدمين والمنصة. الهاتف يستخدم شريطاً سفلياً خاصاً بالدور وقائمة «المزيد» لعناصره الثانوية؛ الصفحات محمية بحارس المسارات، وعمليات البيانات تُراجع في RPC/RLS.

## 7. الأحداث (Events)

| الحدث | المصدر | الأثر |
|------|--------|-------|
| `payment.submitted` | RPC | إشعار للمدير |
| `payment.reviewed` | RPC | اشتراك + إشعار للتلميذ |
| `lesson.published` | trigger | إشعار لمشتركي المادة (اختياري حسب الإعداد) |
| `exam.graded` | RPC | إشعار للتلميذ |
| `deadline.soon` / `deadline.late` | cron | إشعار |
| `live.scheduled` / `live.started` | RPC/webhook | إشعار + دوائر الرئيسية |
| `message.created` | trigger | إشعار للطرف الآخر |
| `subscription.expiring` | cron | إشعار تجديد |

## 8. الحدود التقنية الصريحة
- لا حماية مطلقة للمحتوى على الويب وiOS (التقاط الشاشة ممكن) — العلامة المائية للردع والتتبع.
- Android TV: لا كاميرا/تصوير امتحان؛ التركيز على المشاهدة واللايف.
- تحديث APK يتطلب موافقة المستخدم على التثبيت (قيد Android لا يُتجاوز).
