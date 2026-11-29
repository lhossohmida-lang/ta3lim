# DATABASE SCHEMA — قاعدة البيانات

PostgreSQL 15+ (Supabase). المصدر التنفيذي: `supabase/migrations/*.sql`. هذا الملف يصف المخطط ويجب أن يطابقه.
كل الأوقات `timestamptz` (UTC). المعرفات `uuid` (`gen_random_uuid()`) إلا الجداول عالية الحجم (`bigint identity`).

## 1. المخططات (Schemas)
| Schema | المحتوى | مكشوف لـ PostgREST |
|--------|---------|--------------------|
| `public` | الجداول + دوال API (RPC) | نعم |
| `private` | دوال مساعدة للصلاحيات والإشعارات والتدقيق | لا |
| `auth` / `storage` | تديرها Supabase | — |

## 2. الأنواع (Enums)
`user_role(admin, teacher, student)` · `lesson_type(video, pdf, images, files, qcm, paper_exam)` ·
`submission_status(submitted, in_review, graded, returned)` · `payment_status(pending, approved, rejected)` ·
`live_status(scheduled, live, ended, cancelled)` · `request_status(pending, approved, rejected)` ·
`platform_kind(android, android_tv, windows, web, ios_pwa)` · `game_type(mental_math, logic, memory, pattern, culture)` ·
`match_status(waiting, active, finished, abandoned)` · `notif_type(live, test, grade, payment, message, renewal, general, system)`

## 3. الجداول

### 3.1 الهوية والإعدادات
| الجدول | الأعمدة الأساسية | القيود والفهارس |
|--------|------------------|-----------------|
| `profiles` | `id`→auth.users, `role`, `full_name`, `phone`, `phone_verified_at`, `avatar_path`, `locale`, `level`, `stream`, `wilaya`, `is_banned`, `created_at`, `updated_at` | `phone` UNIQUE؛ trigger ينشئه عند `auth.users insert`؛ trigger يمنع المستخدم من تغيير `role/is_banned/phone_verified_at` |
| `app_settings` | `key` PK, `value jsonb`, `is_public`, `updated_at`, `updated_by` | المفاتيح: `subscription_price_dzd`, `subscription_days`, `payment_info`(RIP…), `max_devices`, `admin_mfa_required`, `require_phone_for_payment`, `chat_filter`(links/phones), `offline_license_days`, `exam_dates`, `notify_on_publish` |
| `devices` | `id`, `user_id`, `device_id`, `platform`, `name`, `session_id`, `created_at`, `last_seen_at`, `revoked_at` | UNIQUE(`user_id`,`device_id`)؛ فهرس (`user_id`) WHERE `revoked_at is null` |
| `audit_log` | `id`, `actor_id`, `action`, `entity`, `entity_id`, `data`, `created_at` | إدراج عبر `private.audit()` فقط |
| `client_errors` | `id`, `user_id`, `message`, `route`, `platform`, `app_version`, `created_at` | إدراج للمسجلين (رسالة ≤ 1000)؛ قراءة المدير |

### 3.2 المحتوى التعليمي
| الجدول | الأعمدة الأساسية | القيود والفهارس |
|--------|------------------|-----------------|
| `subjects` | `id`, `name_ar`, `name_fr`, `slug`, `icon`, `color`, `levels text[]`, `order_index`, `is_published`, `created_at`, `deleted_at` | `slug` UNIQUE |
| `subject_follows` | `user_id`, `subject_id`, `created_at` | PK مركب |
| `teacher_profiles` | `user_id` PK→profiles, `display_name`, `bio`, `photo_path`, `cover_path`, `created_at` | — |
| `teacher_spaces` | `id`, `subject_id`, `teacher_id`, `title`, `description`, `is_hidden`, `order_index`, `created_at` | UNIQUE(`subject_id`,`teacher_id`) |
| `chapters` | `id`, `space_id`, `title`, `order_index`, `is_published`, `created_at`, `deleted_at` | فهرس (`space_id`,`order_index`) |
| `lessons` | `id`, `chapter_id`, `space_id`*, `subject_id`*, `type`, `title`, `description`, `body_text`, `order_index`, `is_published`, `downloadable`, `duration_seconds`, `due_at`, `allow_late`, `is_closed`, `practice_offline`, `max_score`, `source_live_id`, `created_by`, `created_at`, `updated_at`, `deleted_at`, `deleted_by`, `search tsvector` | *تملأ بـ trigger من الفصل؛ GIN على `search`؛ trigram على `title`؛ فهرس (`subject_id`,`due_at`) |
| `lesson_assets` | `id`, `lesson_id`, `kind(video,pdf,image,file,audio)`, `path`, `mime`, `size_bytes`, `sha256`, `duration_seconds`, `order_index` | المسار: `lesson-content/{lesson_id}/{file}` |
| `lesson_progress` | PK(`user_id`,`lesson_id`), `position_seconds`, `percent`, `completed_at`, `updated_at` | يكتب عبر `save_progress()` (الأكبر يفوز) |
| `lesson_view_days` | PK(`user_id`,`lesson_id`,`day`), `watched_seconds` | للإحصائيات |

### 3.3 الاختبارات والامتحانات والآجال
| الجدول | الأعمدة الأساسية | القيود |
|--------|------------------|-------|
| `quiz_questions` | `id`, `lesson_id`, `prompt`, `image_path`, `multi_correct`, `explanation`, `points`, `order_index` | — |
| `quiz_options` | `id`, `question_id`, `label`, `image_path`, `is_correct`, `order_index` | **التلميذ لا يملك SELECT**؛ الوصول عبر `quiz_start()` |
| `quiz_attempts` | `id`, `lesson_id`, `user_id`, `client_id`, `started_at`, `submitted_at`, `answers jsonb`, `score`, `max_score`, `is_late`, `is_practice` | `client_id` UNIQUE (idempotency) |
| `exam_submissions` | `id`, `lesson_id`, `user_id`, `client_id`, `status`, `submitted_at`, `is_late`, `score`, `teacher_note`, `voice_note_path`, `review_started_at`, `graded_by`, `graded_at` | UNIQUE(`lesson_id`,`user_id`)؛ `client_id` UNIQUE |
| `submission_pages` | `id`, `submission_id`, `path`, `order_index`, `annotations jsonb`, `width`, `height` | — |
| `assessment_exemptions` | PK(`lesson_id`,`user_id`), `reason`, `created_by`, `created_at` | — |

حالة الأجل (`private.deadline_state`): `exempt` · `done` · `closed` · `late` (`now() > due_at`) · `soon` (< 48 ساعة) · `open`.

### 3.4 الدفع والاشتراكات
| الجدول | الأعمدة الأساسية | القيود |
|--------|------------------|-------|
| `payments` | `id`, `user_id`, `amount_dzd`, `receipt_path`, `receipt_sha256`, `transaction_ref`, `payer_name`, `status`, `reject_reason`, `reviewed_by`, `reviewed_at`, `subscription_id`, `created_at` | `receipt_sha256` UNIQUE؛ `transaction_ref` UNIQUE (lower, trimmed)؛ دفعة معلقة واحدة لكل مستخدم |
| `subscriptions` | `id`, `user_id`, `payment_id`, `starts_at`, `ends_at`, `source(payment,manual,gift)`, `created_by`, `created_at`, `cancelled_at` | CHECK `ends_at > starts_at`؛ فهرس (`user_id`,`ends_at`) |

`private.has_active_subscription(uid)` = يوجد اشتراك غير ملغى و`now()` بين `starts_at` و`ends_at`.

### 3.5 اللايفات
| الجدول | الأعمدة | ملاحظات |
|--------|---------|---------|
| `live_sessions` | `id`, `space_id`, `subject_id`, `teacher_id`, `title`, `description`, `scheduled_at`, `started_at`, `ended_at`, `status`, `provider`, `provider_ref`, `playback_url`, `chat_enabled`, `slow_mode_seconds`, `replay_lesson_id`, `peak_viewers`, `notified_soon`, `created_at` | `playback_url` يظهر للمشتركين فقط عبر `live_get()` |
| `live_ingest` | `live_id` PK, `ingest_url`, `stream_key` | الأستاذ المالك والمدير فقط |
| `live_messages` | `id`, `live_id`, `user_id`, `body`(1–500), `is_pinned`, `deleted_at`, `deleted_by`, `created_at` | trigger: كتم + وضع بطيء + فلترة |
| `live_mutes` | PK(`live_id`,`user_id`), `muted_until`, `created_by` | — |
| `live_presence` | PK(`live_id`,`user_id`), `joined_at`, `last_seen_at`, `watched_seconds` | نبض كل 30 ثانية |

### 3.6 الدردشة
| الجدول | الأعمدة | ملاحظات |
|--------|---------|---------|
| `chat_requests` | `id`, `student_id`, `teacher_id`, `subject_id`, `message`, `status`, `reviewed_by`, `reviewed_at`, `reject_reason`, `created_at` | طلب معلق واحد لكل (تلميذ، أستاذ) |
| `conversations` | `id`, `student_id`, `teacher_id`, `request_id`, `created_at`, `last_message_at` | UNIQUE(`student_id`,`teacher_id`) |
| `messages` | `id`, `conversation_id`, `sender_id`, `body`, `image_path`, `was_filtered`, `created_at`, `deleted_at` | trigger: فلترة + منع غير المشترك + تحديث `last_message_at` + إشعار |
| `message_reports` | `id`, `message_id`, `reporter_id`, `reason`, `status(open,resolved,dismissed)`, `resolved_by`, `created_at` | — |
| `conversation_reads` | PK(`conversation_id`,`user_id`), `last_read_at` | — |

### 3.7 الألعاب
| الجدول | الأعمدة | ملاحظات |
|--------|---------|---------|
| `game_profiles` | `user_id` PK, `nickname`, `avatar_key`, `total_points`, `created_at` | `lower(nickname)` UNIQUE؛ **مقروء للجميع** (لا بيانات شخصية) |
| `game_bank` | `id`, `game_type`, `difficulty`, `prompt`, `options jsonb`, `answer jsonb`, `explanation`, `is_active` | لا SELECT للعملاء |
| `game_matches` | `id`, `game_type`, `status`, `rounds`, `is_ghost`, `ghost_of`, `created_at`, `started_at`, `ended_at` | — |
| `game_match_players` | PK(`match_id`,`user_id`), `is_ghost`, `score`, `correct`, `finished`, `joined_at` | Realtime |
| `game_rounds` | PK(`match_id`,`idx`), `payload`, `answer`, `starts_at`, `ends_at` | `answer` لا يُقرأ إلا بعد `ends_at` عبر RPC |
| `game_answers` | PK(`match_id`,`idx`,`user_id`), `answer`, `is_correct`, `points`, `elapsed_ms`, `answered_at` | إجابة واحدة لكل جولة |
| `game_queue` | `user_id` PK, `game_type`, `enqueued_at` | — |
| `badges` / `user_badges` | `key`, `name_ar`, `name_fr`, `description_ar`, `icon`, `rule` / PK(`user_id`,`badge_key`) | — |

### 3.8 الإشعارات، البحث، البنك، AI، الرخص، الإصدارات
| الجدول | الأعمدة |
|--------|---------|
| `notifications` | `id`, `user_id`, `type`, `title`, `body`, `data`, `read_at`, `pushed_at`, `created_at` — فهرس (`user_id`,`created_at desc`) |
| `notification_prefs` | `user_id` PK، أعمدة منطقية لكل نوع، `updated_at` |
| `push_tokens` | `token` PK، `user_id`، `platform`، `created_at`، `last_seen_at` |
| `exam_bank` | `id`, `exam_type(BAC,BEM)`, `year`, `session`, `subject_id`, `stream`, `title`, `statement_path`, `solution_path`, `solution_video_path`, `downloadable`, `tags`, `search`, `created_at`, `deleted_at` |
| `exam_bank_lessons` | PK(`exam_id`,`lesson_id`) |
| `search_history` | `id`, `user_id`, `query`, `created_at` |
| `ai_messages` | `id`, `user_id`, `role(user,assistant)`, `content`, `meta`, `created_at` |
| `offline_licenses` | `id`, `user_id`, `device_id`, `lesson_id`, `issued_at`, `expires_at`, `revoked_at` — UNIQUE(`user_id`,`device_id`,`lesson_id`) |
| `releases` | `id`, `platform`, `channel`, `version`, `version_code`, `url`, `sha256`, `size_bytes`, `signature`, `notes`, `is_active`, `published_at` — UNIQUE(`platform`,`channel`,`version`) |

## 4. سياسات الصلاحيات (ملخص RLS)

| الجدول | قراءة | كتابة |
|--------|-------|-------|
| `profiles` | الذات، الطاقم (أستاذ: تلاميذ تفاعلوا معه؛ مدير: الكل) | الذات (أعمدة آمنة فقط)؛ المدير |
| `subjects`, `teacher_spaces`, `chapters`, `lessons` (البيانات الوصفية) | أي مستخدم مسجل: المنشور وغير المخفي؛ الأستاذ: مساحاته؛ المدير: الكل | الأستاذ في مساحته؛ المدير |
| `lesson_assets`, `quiz_questions` | `private.can_access_lesson_content()` (اشتراك + جهاز صالح، أو طاقم) | الطاقم المالك |
| `quiz_options` | الطاقم فقط | الطاقم المالك |
| `lesson_progress`, `quiz_attempts`, `exam_submissions` | الذات؛ أستاذ الدرس؛ المدير | عبر RPC فقط |
| `payments` | الذات؛ المدير | إدراج عبر `payment_submit()`؛ مراجعة عبر `payment_review()` |
| `subscriptions` | الذات؛ المدير | المدير عبر RPC |
| `live_sessions` | المسجلون (بدون `playback_url` للعامة: يُجلب عبر RPC) | الأستاذ المالك؛ المدير |
| `live_messages` | المشتركون والطاقم | المشتركون (trigger)؛ الحذف/التثبيت: الأستاذ/المدير |
| `conversations`, `messages` | الطرفان؛ المدير (مع إعلان) | الطرفان (التلميذ يجب أن يكون مشتركاً) |
| `game_*` | ملفات الألعاب والنتائج: الجميع؛ الجولات/الإجابات: المشاركون | عبر RPC فقط |
| `notifications` | الذات | تحديث `read_at` للذات؛ الإدراج من الخادم |
| `app_settings` | `is_public` للجميع؛ الباقي للمدير | المدير |
| `audit_log`, `releases`(كتابة) | المدير | الخادم/المدير |

دوال المساعدة (`private`): `role()`, `is_admin()` (يفرض aal2 عند `admin_mfa_required`), `is_teacher()`, `is_staff()`,
`has_active_subscription(uid)`, `current_device_ok()`, `owns_space(space)`, `teaches_lesson(lesson)`,
`can_access_lesson_content(lesson)`, `deadline_state(lesson, user)`, `notify(...)`, `audit(...)`, `filter_text(text)`.

### Storage
| Bucket | عام | المسار | القراءة | الكتابة |
|--------|-----|-------|---------|---------|
| `lesson-content` | لا | `{lesson_id}/…` | `can_access_lesson_content(lesson_id)` | الطاقم المالك |
| `receipts` | لا | `{user_id}/…` | المالك، المدير | المالك |
| `submissions` | لا | `{user_id}/{submission}/…` | المالك، أستاذ الدرس، المدير | المالك؛ التصحيح: الأستاذ |
| `voice-notes` | لا | `{submission_id}/…` | صاحب التسليم، الطاقم | الطاقم |
| `chat-images` | لا | `{conversation_id}/…` | طرفا المحادثة، المدير | طرفا المحادثة |
| `exam-bank` | لا | `{exam_id}/…` | المشتركون، الطاقم | المدير |
| `avatars`, `teacher-media` | نعم | `{user_id}/…` | الجميع | المالك |
| `releases` | نعم | `{platform}/{channel}/…` | الجميع | service role فقط |

## 5. سياسات الحذف والاحتفاظ
| البيانات | السياسة |
|---------|---------|
| الدروس والفصول والمواد | حذف ناعم (`deleted_at`)؛ الاسترجاع خلال 30 يوماً؛ الحذف النهائي للمدير (`purge_lesson`) يحذف الملفات |
| رسائل الدردشة | حذف ناعم؛ تبقى للمدير 12 شهراً لأغراض الحماية ثم تُحذف بمهمة مجدولة |
| رسائل اللايف | تبقى مع التسجيل؛ تُحذف بعد 6 أشهر |
| وصولات الدفع | تُحتفظ 5 سنوات (محاسبة)؛ لا تُحذف مع الحساب بل تُجهّل |
| حساب التلميذ | حذف عند الطلب: تُحذف البيانات الشخصية والتسليمات؛ الدفعات تُجهّل (`user_id` ⇐ null) |
| `audit_log` | 24 شهراً |
| `search_history` | آخر 50 بحثاً لكل مستخدم (trigger يقص الأقدم) |
| `notifications` | 90 يوماً |
| `game_rounds/answers` | 60 يوماً (تبقى النتائج المجمعة والشارات) |
