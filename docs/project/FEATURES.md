# FEATURES — سجل الميزات

الحالات: ⬜ لم يبدأ · 🟨 قيد التنفيذ · ✅ منفذ ومختبر · 🔑 منفذ وينتظر مفتاحاً/حساباً خارجياً (يعمل بـ Mock) · ⛔ محظور بقيد خارجي (موثق)
التفاصيل والشروط في `MASTER_PRD.md`. الملفات: SQL = `supabase/migrations`, S = `src/lib/services`, R = `src/routes`.

## الأساس
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| FND-01 | مشروع SvelteKit SPA + TS strict | ⬜ | `vite.config.ts`, `src/app.html` | `pnpm check` | — |
| FND-02 | رموز التصميم + المكونات الأساسية | ⬜ | `src/lib/design`, `src/lib/components/ui` | e2e smoke | FND-01 |
| FND-03 | i18n عربي/فرنسي + RTL | ⬜ | `src/lib/i18n` | `tests/unit/i18n.test.ts` | FND-01 |
| FND-04 | واجهات المشغلات + المشغل المحلي PGlite | ⬜ | `S/driver/*` | `tests/db/*` | FND-01 |
| FND-05 | مشغل Supabase | ⬜ | `S/driver/supabase` | تكامل يدوي (يتطلب المشروع) | FND-04 |
| FND-06 | الاختبارات (Vitest + PGlite + Playwright) | ⬜ | `vitest.config.ts`, `tests/` | — | FND-01 |

## المستخدمون والصلاحيات
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| AUTH-01/02 | تسجيل ودخول | ⬜ | SQL `0002`, S `auth.ts`, R `login`, `register` | `tests/db/auth.test.ts` | FND-04 |
| AUTH-03 | Google Sign-In | ⬜ | S `auth.ts` | يدوي | AUTH-01، إعداد Google OAuth |
| AUTH-04 | تأكيد الهاتف | ⬜ | R `verify-phone` | mock OTP | مزود SMS |
| AUTH-05/06/07 | الأجهزة + حد 3 + إخراج جهاز | ⬜ | SQL `register_device`, R `settings/devices`, `devices/limit` | `tests/db/devices.test.ts` | AUTH-01 |
| AUTH-08 | استعادة الحساب | ⬜ | R `recover`, `reset-password` | يدوي/mock | AUTH-01 |
| AUTH-09 | MFA المدير + التدقيق | ⬜ | SQL `private.is_admin`, R `mfa` | `tests/db/admin.test.ts` | AUTH-01 |
| AUTH-10 | RLS لكل الجداول | ⬜ | SQL `*` | `tests/db/rls.test.ts` | كل الجداول |

## المحتوى
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| CAT-01 | إدارة المواد | ⬜ | R `admin/subjects` | `tests/db/catalog.test.ts` | AUTH-10 |
| CAT-02/03/06 | واجهة الأستاذ + إخفاء + بياناته | ⬜ | R `admin/teachers`, `teacher` | catalog.test | CAT-01 |
| CAT-04/05 | الفصول والدروس + السحب | ⬜ | R `teacher/spaces/[id]`, SQL `reorder_*` | catalog.test | CAT-02 |
| CAT-07 | إحصائيات الأستاذ | ⬜ | SQL `teacher_stats`, R `teacher/stats` | stats.test | LES-07 |
| LES-01/04 | أنواع الدروس + العارضات | ⬜ | `components/lesson/*` | e2e | CAT-05 |
| LES-02/03 | رفع بتقدم + استئناف (TUS) | ⬜ | `components/Uploader.svelte`, S `files` | unit (chunking) | FND-05 |
| LES-05/06/07 | التقدم + الإكمال + الإحصائيات | ⬜ | SQL `save_progress` | progress.test | CAT-05 |
| LES-08 | المحذوفات والاسترجاع | ⬜ | R `teacher/trash` | catalog.test | CAT-05 |
| QCM-01..04 | QCM كامل | ⬜ | SQL `quiz_*`, `components/QuizRunner.svelte` | quiz.test | CAT-05 |
| EXM-01..05 | امتحان ورقي + تصحيح فوق الصور + صوت | ⬜ | SQL `exam_*`, `components/Annotator.svelte`, `VoiceRecorder.svelte` | exam.test | CAT-05 |
| DL-01..07 | الآجال | ⬜ | SQL `deadline_state`, `my_deadlines`, `late_students` | deadlines.test | QCM, EXM |

## الاشتراكات والإدارة
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| PAY-01..06 | الدفع اليدوي | ⬜ | SQL `payment_*`, R `subscription`, `admin/payments` | payments.test | AUTH |
| SUB-01..03 | الاشتراكات + التذكير + التحقق | ⬜ | SQL `has_active_subscription`, `run_scheduled_jobs` | payments.test | PAY |
| ADM-01..11 | لوحة المدير | ⬜ | SQL `admin_dashboard`, R `admin/*` | admin.test | الكل |
| NOTIF-01 | إشعارات داخلية | ⬜ | SQL `private.notify`, R `notifications` | notify.test | AUTH |
| NOTIF-02/03 | Push Android/Web | 🔑 | `supabase/functions/push-dispatch`, `platform/push.ts` | mock | FCM service account |
| NOTIF-04..09 | أنواع + تفضيلات | ⬜ | SQL `notification_prefs` | notify.test | NOTIF-01 |

## التفاعل
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| LIVE-01..08 | اللايفات | ⬜ | SQL `live_*`, R `live`, `teacher/live`, fn `live-provider` | live.test | SUB |
| LIVE-04 | بث RTMPS حقيقي | 🔑 | fn `live-provider` | mock provider | حساب Cloudflare Stream |
| CHAT-01..08 | الدردشة | ⬜ | SQL `chat_*`, R `chat` | chat.test | SUB |
| GAME-01..08 | الألعاب | ⬜ | SQL `game_*`, R `games` | games.test | AUTH |
| BANK-01..08 | بنك الامتحانات | ⬜ | SQL `exam_bank`, R `bank`, `admin/bank` | bank.test | SUB |
| AI-01..04 | المساعد الذكي | 🔑 | fn `ai-assistant`, SQL `ai_context`, R `teacher/ai`, `admin/ai` | ai_context.test | مفتاح OpenRouter |
| SRCH-01..08 | البحث والتوصيات | ⬜ | SQL `search_all`, `recommendations` | search.test | CAT |

## الحماية والمنصات
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| PROT-01 | علامة مائية | ⬜ | `components/Watermark.svelte` | e2e | — |
| PROT-02 | منع الالتقاط | ⬜ | `platform/secure-screen.ts`, Android plugin, Tauri | يدوي على الجهاز | PLAT |
| PROT-03..05 | تحميل مشفر + رخصة + قفل | ⬜ | `offline/downloads.ts`, SQL `issue_offline_license` | `tests/unit/crypto.test.ts` | SUB |
| OFF-01..06 | دون إنترنت + مزامنة | ⬜ | `service-worker.ts`, `offline/outbox.ts` | `tests/unit/outbox.test.ts` | — |
| PLAT-01/02 | Web + PWA | ⬜ | `static/manifest.webmanifest` | e2e | FND |
| PLAT-03/04 | Android + TV | ⬜ | `android/` | بناء APK | FND |
| PLAT-05 | Windows | ⛔ | `src-tauri/` | بناء EXE | Rust + MSVC غير مثبتين على جهاز التطوير الحالي |

## التحديثات والنشر
| ID | الميزة | الحالة | التنفيذ | الاختبارات | الاعتماديات |
|----|--------|--------|---------|-----------|-------------|
| UPD-01 | تحديث Windows | ⬜ | `src-tauri`, `platform/updater.ts` | يدوي | PLAT-05 |
| UPD-02 | تحديث Android | ⬜ | `AppUpdaterPlugin.java`, `platform/updater.ts` | `tests/unit/version.test.ts` + يدوي | PLAT-03 |
| UPD-03 | تحديث PWA | ⬜ | `service-worker.ts`, `components/UpdatePrompt.svelte` | e2e | PLAT-01 |
| UPD-04/05 | نشر موحد + تراجع | ⬜ | `scripts/release.mjs`, `scripts/rollback.mjs` | `tests/unit/manifest.test.ts` | UPD-01..03 |
