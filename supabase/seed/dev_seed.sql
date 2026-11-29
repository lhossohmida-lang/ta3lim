-- DEVELOPMENT / DEMO DATA ONLY — loaded by the local PGlite driver. NEVER apply to production.
-- Accounts (password for all: demo12345):
--   admin@demo.local (admin, MFA code 123456) · teacher@demo.local · teacher2@demo.local
--   student@demo.local (subscribed) · free@demo.local (not subscribed)

insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000001', 'admin@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"مدير المنصة"}'),
  ('00000000-0000-4000-a000-000000000002', 'teacher@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"كريم بن علي"}'),
  ('00000000-0000-4000-a000-000000000003', 'teacher2@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"ليلى منصوري"}'),
  ('00000000-0000-4000-a000-000000000004', 'student@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"أمين بوزيد"}'),
  ('00000000-0000-4000-a000-000000000005', 'free@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"نور الهدى"}'),
  ('00000000-0000-4000-a000-000000000006', 'yasmine@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"ياسمين عمراني"}'),
  ('00000000-0000-4000-a000-000000000007', 'walid@demo.local', 'sha256:c0fd17f6d4a1d8782b89c6af7c9013ad03c9630bc1765e2aab2fb5d03a7fa6d8', now(), '{"full_name":"وليد شريف"}');

insert into auth.local_mfa (user_id, verified) values ('00000000-0000-4000-a000-000000000001', true);

update public.profiles set role = 'admin', onboarded = true where id = '00000000-0000-4000-a000-000000000001';
update public.profiles set role = 'teacher', onboarded = true where id in ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000003');
update public.profiles set level = '3AS', stream = 'sciences', wilaya = 'الجزائر', onboarded = true
  where id in ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000005', '00000000-0000-4000-a000-000000000006', '00000000-0000-4000-a000-000000000007');

insert into public.teacher_profiles (user_id, display_name, bio) values
  ('00000000-0000-4000-a000-000000000002', 'أ. كريم بن علي', 'أستاذ رياضيات وفيزياء في التعليم الثانوي منذ 12 سنة. أركز على الفهم قبل الحفظ.'),
  ('00000000-0000-4000-a000-000000000003', 'أ. ليلى منصوري', 'أستاذة علوم طبيعية ولغة عربية. أحب تبسيط الدروس بالأمثلة والخرائط الذهنية.');

update public.app_settings set value = '4500' where key = 'subscription_price_dzd';
update public.app_settings set value = '{"rip": "00799999 0000000000 00", "holder": "حساب تجريبي — لا تحوّل أموالاً", "bank": "CCP / BaridiMob", "instructions": "اكتب اسمك الكامل في خانة الملاحظات عند التحويل."}' where key = 'payment_info';
update public.app_settings set value = '{"BAC": "2027-06-13T08:00:00+01:00", "BEM": "2027-05-25T08:00:00+01:00"}' where key = 'exam_dates';

insert into public.subjects (id, name_ar, name_fr, slug, icon, color, levels, order_index, is_published) values
  ('10000000-0000-4000-a000-000000000001', 'الرياضيات', 'Mathématiques', 'maths', 'sigma', 'brand', '{3AS,4AM}', 1, true),
  ('10000000-0000-4000-a000-000000000002', 'العلوم الفيزيائية', 'Physique-Chimie', 'physique', 'atom', 'brand', '{3AS,4AM}', 2, true),
  ('10000000-0000-4000-a000-000000000003', 'علوم الطبيعة والحياة', 'Sciences naturelles', 'svt', 'leaf', 'brand', '{3AS,4AM}', 3, true),
  ('10000000-0000-4000-a000-000000000004', 'اللغة العربية', 'Arabe', 'arabe', 'book-open', 'brand', '{3AS,4AM}', 4, true),
  ('10000000-0000-4000-a000-000000000005', 'اللغة الفرنسية', 'Français', 'francais', 'languages', 'brand', '{3AS,4AM}', 5, true),
  ('10000000-0000-4000-a000-000000000006', 'الفلسفة', 'Philosophie', 'philo', 'brain', 'brand', '{3AS}', 6, true);

insert into public.teacher_spaces (id, subject_id, teacher_id, title, description, order_index) values
  ('20000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', 'رياضيات البكالوريا', 'تحضير شامل لمادة الرياضيات — شعبة علوم تجريبية.', 1),
  ('20000000-0000-4000-a000-000000000002', '10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000002', 'فيزياء البكالوريا', 'الميكانيك، الكهرباء والتحولات النووية.', 1),
  ('20000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000003', 'علوم الطبيعة والحياة', 'البروتينات، الطاقة والمناعة.', 1),
  ('20000000-0000-4000-a000-000000000004', '10000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000003', 'العربية وآدابها', 'النصوص، البلاغة والعروض.', 1);

insert into public.chapters (id, space_id, title, order_index) values
  ('30000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001', 'الدوال الأسية واللوغاريتمية', 0),
  ('30000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000001', 'المتتاليات العددية', 1),
  ('30000000-0000-4000-a000-000000000003', '20000000-0000-4000-a000-000000000001', 'الأعداد المركبة', 2),
  ('30000000-0000-4000-a000-000000000004', '20000000-0000-4000-a000-000000000002', 'الميكانيك', 0),
  ('30000000-0000-4000-a000-000000000005', '20000000-0000-4000-a000-000000000003', 'التركيب الضوئي', 0),
  ('30000000-0000-4000-a000-000000000006', '20000000-0000-4000-a000-000000000004', 'البلاغة', 0);

insert into public.lessons (id, chapter_id, type, title, description, body_text, order_index, is_published, duration_seconds, due_at, practice_offline, max_score) values
  ('40000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001', 'video', 'مدخل إلى الدالة الأسية', 'تعريف الدالة الأسية، خواصها الجبرية ومنحناها البياني.', 'الدالة الأسية هي الدالة الوحيدة القابلة للاشتقاق على مجموعة الأعداد الحقيقية والتي تساوي مشتقتها وتأخذ القيمة 1 عند الصفر.', 0, true, 596, null, false, 20),
  ('40000000-0000-4000-a000-000000000002', '30000000-0000-4000-a000-000000000001', 'pdf', 'ملخص الدوال الأسية', 'ملخص من صفحتين بكل القواعد والنهايات المهمة.', 'خواص الدالة الأسية: exp(a+b) = exp(a) exp(b). النهايات عند زائد ومناقص ما لا نهاية.', 1, true, 0, null, false, 20),
  ('40000000-0000-4000-a000-000000000003', '30000000-0000-4000-a000-000000000001', 'qcm', 'اختبار: الدوال الأسية', 'أربعة أسئلة سريعة للتحقق من فهمك.', '', 2, true, 0, now() + interval '2 days', true, 20),
  ('40000000-0000-4000-a000-000000000004', '30000000-0000-4000-a000-000000000002', 'images', 'تمارين محلولة: المتتاليات', 'تمرينان محلولان خطوة بخطوة.', 'المتتالية الحسابية، المتتالية الهندسية، الحد العام والمجموع.', 0, true, 0, null, false, 20),
  ('40000000-0000-4000-a000-000000000005', '30000000-0000-4000-a000-000000000002', 'qcm', 'اختبار سريع: المتتاليات', 'اختبار قصير بأجل منتهٍ.', '', 1, true, 0, now() - interval '1 day', false, 20),
  ('40000000-0000-4000-a000-000000000006', '30000000-0000-4000-a000-000000000003', 'paper_exam', 'فرض منزلي: الأعداد المركبة', 'حل التمارين الثلاثة على ورقة ثم صوّرها وأرسلها.', 'التمرين 1: اكتب العدد المركب على الشكل الأسي.', 0, true, 0, now() + interval '5 days', false, 20),
  ('40000000-0000-4000-a000-000000000007', '30000000-0000-4000-a000-000000000003', 'files', 'سلسلة تمارين الأعداد المركبة', 'ملف تمارين للتحميل.', '', 1, true, 0, null, false, 20),
  ('40000000-0000-4000-a000-000000000008', '30000000-0000-4000-a000-000000000004', 'video', 'قوانين نيوتن', 'القانون الأول والثاني والثالث مع أمثلة.', 'مبدأ العطالة، القانون الأساسي للتحريك، مبدأ الفعلين المتبادلين.', 0, true, 596, null, false, 20),
  ('40000000-0000-4000-a000-000000000009', '30000000-0000-4000-a000-000000000004', 'paper_exam', 'امتحان تجريبي: الميكانيك', 'امتحان ورقي مصحح من الأستاذ.', '', 1, true, 0, now() - interval '3 days', false, 20),
  ('40000000-0000-4000-a000-000000000010', '30000000-0000-4000-a000-000000000005', 'video', 'المرحلة الكيموضوئية', 'آليات تحويل الطاقة الضوئية إلى طاقة كيميائية.', 'التركيب الضوئي، اليخضور، المرحلة الكيموضوئية والمرحلة الكيموحيوية.', 0, true, 596, null, false, 20),
  ('40000000-0000-4000-a000-000000000011', '30000000-0000-4000-a000-000000000006', 'pdf', 'التشبيه والاستعارة', 'درس البلاغة مع أمثلة من الشعر العربي.', 'التشبيه أركانه أربعة: المشبه والمشبه به وأداة التشبيه ووجه الشبه.', 0, true, 0, null, false, 20),
  ('40000000-0000-4000-a000-000000000012', '30000000-0000-4000-a000-000000000001', 'video', 'الدالة اللوغاريتمية النيبيرية', 'مسودة — لم تُنشر بعد.', '', 3, false, 596, null, false, 20);

insert into public.lesson_assets (lesson_id, kind, path, file_name, mime, size_bytes, duration_seconds, order_index) values
  ('40000000-0000-4000-a000-000000000001', 'video', '40000000-0000-4000-a000-000000000001/demo/bbb.m3u8', 'cours.m3u8', 'application/vnd.apple.mpegurl', 0, 596, 0),
  ('40000000-0000-4000-a000-000000000002', 'pdf', '40000000-0000-4000-a000-000000000002/demo/summary.pdf', 'ملخص.pdf', 'application/pdf', 2048, 0, 0),
  ('40000000-0000-4000-a000-000000000004', 'image', '40000000-0000-4000-a000-000000000004/demo/exercise-1.svg', 'تمرين 1', 'image/svg+xml', 1024, 0, 0),
  ('40000000-0000-4000-a000-000000000004', 'image', '40000000-0000-4000-a000-000000000004/demo/exercise-2.svg', 'تمرين 2', 'image/svg+xml', 1024, 0, 1),
  ('40000000-0000-4000-a000-000000000006', 'pdf', '40000000-0000-4000-a000-000000000006/demo/summary.pdf', 'نص الفرض.pdf', 'application/pdf', 2048, 0, 0),
  ('40000000-0000-4000-a000-000000000007', 'file', '40000000-0000-4000-a000-000000000007/demo/summary.pdf', 'سلسلة_تمارين.pdf', 'application/pdf', 2048, 0, 0),
  ('40000000-0000-4000-a000-000000000008', 'video', '40000000-0000-4000-a000-000000000008/demo/bbb.m3u8', 'newton.m3u8', 'application/vnd.apple.mpegurl', 0, 596, 0),
  ('40000000-0000-4000-a000-000000000009', 'pdf', '40000000-0000-4000-a000-000000000009/demo/summary.pdf', 'الموضوع.pdf', 'application/pdf', 2048, 0, 0),
  ('40000000-0000-4000-a000-000000000010', 'video', '40000000-0000-4000-a000-000000000010/demo/bbb.m3u8', 'photo.m3u8', 'application/vnd.apple.mpegurl', 0, 596, 0),
  ('40000000-0000-4000-a000-000000000011', 'pdf', '40000000-0000-4000-a000-000000000011/demo/summary.pdf', 'البلاغة.pdf', 'application/pdf', 2048, 0, 0);

insert into storage.objects (bucket_id, name, owner)
select 'lesson-content', a.path, '00000000-0000-4000-a000-000000000002' from public.lesson_assets a;

insert into public.quiz_questions (id, lesson_id, prompt, multi_correct, explanation, points, order_index) values
  ('50000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000003', 'ما قيمة exp(0)؟', false, 'الدالة الأسية تأخذ القيمة 1 عند الصفر.', 5, 0),
  ('50000000-0000-4000-a000-000000000002', '40000000-0000-4000-a000-000000000003', 'أيّ العبارات التالية صحيحة؟', true, 'exp موجبة تماماً ومتزايدة تماماً على ℝ.', 5, 1),
  ('50000000-0000-4000-a000-000000000003', '40000000-0000-4000-a000-000000000003', 'مشتقة الدالة x ↦ exp(2x) هي:', false, 'مشتقة exp(u) هي u′·exp(u).', 5, 2),
  ('50000000-0000-4000-a000-000000000004', '40000000-0000-4000-a000-000000000003', 'نهاية exp(x) عندما يؤول x إلى −∞:', false, 'المنحنى يقترب من محور الفواصل.', 5, 3),
  ('50000000-0000-4000-a000-000000000005', '40000000-0000-4000-a000-000000000005', 'متتالية حسابية حدها الأول 3 وأساسها 2. ما حدها الخامس؟', false, 'u₅ = u₁ + 4r = 3 + 8 = 11', 10, 0),
  ('50000000-0000-4000-a000-000000000006', '40000000-0000-4000-a000-000000000005', 'متتالية هندسية أساسها 1/2: هي', false, 'أساس بين 0 و1 وحد أول موجب ⇒ متناقصة.', 10, 1);

insert into public.quiz_options (question_id, label, is_correct, order_index) values
  ('50000000-0000-4000-a000-000000000001', '0', false, 0), ('50000000-0000-4000-a000-000000000001', '1', true, 1),
  ('50000000-0000-4000-a000-000000000001', 'e', false, 2), ('50000000-0000-4000-a000-000000000001', 'غير معرفة', false, 3),
  ('50000000-0000-4000-a000-000000000002', 'exp(x) > 0 لكل x', true, 0), ('50000000-0000-4000-a000-000000000002', 'exp متزايدة تماماً', true, 1),
  ('50000000-0000-4000-a000-000000000002', 'exp(a+b) = exp(a) + exp(b)', false, 2), ('50000000-0000-4000-a000-000000000002', 'exp(1) = 1', false, 3),
  ('50000000-0000-4000-a000-000000000003', 'exp(2x)', false, 0), ('50000000-0000-4000-a000-000000000003', '2·exp(2x)', true, 1),
  ('50000000-0000-4000-a000-000000000003', '2x·exp(2x)', false, 2), ('50000000-0000-4000-a000-000000000003', 'exp(2)', false, 3),
  ('50000000-0000-4000-a000-000000000004', '0', true, 0), ('50000000-0000-4000-a000-000000000004', '+∞', false, 1),
  ('50000000-0000-4000-a000-000000000004', '−∞', false, 2), ('50000000-0000-4000-a000-000000000004', '1', false, 3),
  ('50000000-0000-4000-a000-000000000005', '11', true, 0), ('50000000-0000-4000-a000-000000000005', '13', false, 1),
  ('50000000-0000-4000-a000-000000000005', '10', false, 2), ('50000000-0000-4000-a000-000000000005', '48', false, 3),
  ('50000000-0000-4000-a000-000000000006', 'متناقصة (إن كان حدها الأول موجباً)', true, 0), ('50000000-0000-4000-a000-000000000006', 'متزايدة دائماً', false, 1),
  ('50000000-0000-4000-a000-000000000006', 'ثابتة', false, 2);

-- follows, subscriptions, payments
insert into public.subject_follows (user_id, subject_id)
select u.id, s.id from (values ('00000000-0000-4000-a000-000000000004'::uuid), ('00000000-0000-4000-a000-000000000005'::uuid),
  ('00000000-0000-4000-a000-000000000006'::uuid), ('00000000-0000-4000-a000-000000000007'::uuid)) u(id)
cross join public.subjects s where s.slug in ('maths', 'physique', 'svt', 'arabe');

insert into public.payments (id, user_id, payer_name, amount_dzd, receipt_path, receipt_sha256, transaction_ref, status, reviewed_by, reviewed_at, created_at) values
  ('80000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004', 'أمين بوزيد', 4500, '00000000-0000-4000-a000-000000000004/demo/receipt.svg', repeat('a', 64), 'CCP-DEMO-0001', 'approved', '00000000-0000-4000-a000-000000000001', now() - interval '65 days', now() - interval '66 days'),
  ('80000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000006', 'ياسمين عمراني', 4500, '00000000-0000-4000-a000-000000000006/demo/receipt.svg', repeat('b', 64), 'CCP-DEMO-0002', 'approved', '00000000-0000-4000-a000-000000000001', now() - interval '20 days', now() - interval '21 days'),
  ('80000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000005', 'نور الهدى', 4500, '00000000-0000-4000-a000-000000000005/demo/receipt.svg', repeat('c', 64), 'CCP-DEMO-0003', 'pending', null, null, now() - interval '3 hours');

insert into storage.objects (bucket_id, name, owner) values
  ('receipts', '00000000-0000-4000-a000-000000000004/demo/receipt.svg', '00000000-0000-4000-a000-000000000004'),
  ('receipts', '00000000-0000-4000-a000-000000000006/demo/receipt.svg', '00000000-0000-4000-a000-000000000006'),
  ('receipts', '00000000-0000-4000-a000-000000000005/demo/receipt.svg', '00000000-0000-4000-a000-000000000005');

insert into public.subscriptions (user_id, payment_id, starts_at, ends_at, source, created_by) values
  ('00000000-0000-4000-a000-000000000004', '80000000-0000-4000-a000-000000000001', now() - interval '65 days', now() + interval '300 days', 'payment', '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000006', '80000000-0000-4000-a000-000000000002', now() - interval '355 days', now() + interval '10 days', 'payment', '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000007', null, now() - interval '30 days', now() + interval '335 days', 'gift', '00000000-0000-4000-a000-000000000001');
update public.payments p set subscription_id = s.id from public.subscriptions s where s.payment_id = p.id;

-- progress & views
insert into public.lesson_progress (user_id, lesson_id, position_seconds, percent, completed_at) values
  ('00000000-0000-4000-a000-000000000004', '40000000-0000-4000-a000-000000000001', 230, 38, null),
  ('00000000-0000-4000-a000-000000000004', '40000000-0000-4000-a000-000000000002', 0, 100, now() - interval '2 days'),
  ('00000000-0000-4000-a000-000000000006', '40000000-0000-4000-a000-000000000001', 596, 100, now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000007', '40000000-0000-4000-a000-000000000008', 120, 20, null);
insert into public.lesson_view_days (user_id, lesson_id, day, watched_seconds) values
  ('00000000-0000-4000-a000-000000000004', '40000000-0000-4000-a000-000000000001', current_date - 1, 230),
  ('00000000-0000-4000-a000-000000000006', '40000000-0000-4000-a000-000000000001', current_date - 2, 596),
  ('00000000-0000-4000-a000-000000000007', '40000000-0000-4000-a000-000000000008', current_date, 120),
  ('00000000-0000-4000-a000-000000000006', '40000000-0000-4000-a000-000000000010', current_date - 3, 400);

-- a paper exam waiting for grading (pages are demo images)
insert into public.exam_submissions (id, lesson_id, user_id, student_name, client_id, status, submitted_at, is_late) values
  ('90000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000009', '00000000-0000-4000-a000-000000000006', 'ياسمين عمراني', '90000000-0000-4000-a000-0000000000c1', 'submitted', now() - interval '4 days', false);
insert into public.submission_pages (submission_id, path, order_index, width, height) values
  ('90000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000006/90000000-0000-4000-a000-0000000000c1/demo/answer-page.svg', 0, 1000, 1400);
insert into storage.objects (bucket_id, name, owner) values
  ('submissions', '00000000-0000-4000-a000-000000000006/90000000-0000-4000-a000-0000000000c1/demo/answer-page.svg', '00000000-0000-4000-a000-000000000006');

-- lives: one on air, one later today, one finished with a replay
insert into public.live_sessions (id, space_id, subject_id, teacher_id, teacher_name, title, description, scheduled_at, started_at, status, peak_viewers) values
  ('60000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', 'أ. كريم بن علي', 'مراجعة مباشرة: الدوال الأسية', 'أسئلتكم قبل الفرض.', now() - interval '20 minutes', now() - interval '18 minutes', 'live', 23),
  ('60000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000003', 'أ. ليلى منصوري', 'حصة: المناعة', 'الاستجابة المناعية الخلطية.', now() + interval '3 hours', null, 'scheduled', 0);
insert into public.live_streams (live_id, provider, provider_ref, playback_url, ingest_url, stream_key) values
  ('60000000-0000-4000-a000-000000000001', 'mock', 'demo', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', 'rtmps://live.example.invalid:443/live', 'demo-stream-key'),
  ('60000000-0000-4000-a000-000000000002', 'mock', 'demo', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', 'rtmps://live.example.invalid:443/live', 'demo-stream-key-2');
-- fixtures below bypass the chat triggers (they require a signed-in caller)
set session_replication_role = replica;
insert into public.live_messages (live_id, user_id, author_name, author_role, body, is_pinned, created_at) values
  ('60000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', 'كريم بن علي', 'teacher', 'مرحباً بالجميع! اكتبوا أسئلتكم هنا.', true, now() - interval '17 minutes'),
  ('60000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000006', 'ياسمين عمراني', 'student', 'أستاذ، هل نهاية exp(x)/x عند +∞ هي +∞؟', false, now() - interval '10 minutes'),
  ('60000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', 'كريم بن علي', 'teacher', 'نعم، الدالة الأسية «تتغلب» على أي كثير حدود.', false, now() - interval '9 minutes');

-- chat: one approved conversation, one pending request
insert into public.chat_requests (id, student_id, teacher_id, subject_id, message, status, reviewed_by, reviewed_at) values
  ('a0000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000002', '10000000-0000-4000-a000-000000000001', 'عندي سؤال حول تمرين الأعداد المركبة.', 'approved', '00000000-0000-4000-a000-000000000001', now() - interval '2 days'),
  ('a0000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000007', '00000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000003', 'أريد توضيحاً حول المرحلة الكيموحيوية.', 'pending', null, null);
insert into public.conversations (id, student_id, teacher_id, student_name, teacher_name, request_id, last_message_at) values
  ('b0000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000002', 'أمين بوزيد', 'أ. كريم بن علي', 'a0000000-0000-4000-a000-000000000001', now() - interval '1 hour');
insert into public.messages (conversation_id, sender_id, body, created_at) values
  ('b0000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000004', 'السلام عليكم أستاذ، في التمرين 2 كيف نحدد العمدة؟', now() - interval '3 hours'),
  ('b0000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002', 'وعليكم السلام. احسب cos θ = Re(z)/|z| و sin θ = Im(z)/|z| ثم استنتج θ.', now() - interval '1 hour');

set session_replication_role = origin;

-- games: pseudonymous profiles
insert into public.game_profiles (user_id, nickname, avatar_key, total_points, matches_played, matches_won) values
  ('00000000-0000-4000-a000-000000000004', 'نجم_الرياضيات', 'fox', 2350, 18, 11),
  ('00000000-0000-4000-a000-000000000006', 'Sahara_Fox', 'cat', 3120, 24, 15),
  ('00000000-0000-4000-a000-000000000007', 'Brain_42', 'owl', 980, 9, 3);
insert into public.user_badges (user_id, badge_key) values
  ('00000000-0000-4000-a000-000000000004', 'first_match'), ('00000000-0000-4000-a000-000000000004', 'first_win'),
  ('00000000-0000-4000-a000-000000000004', 'ten_matches'), ('00000000-0000-4000-a000-000000000004', 'points_1000');

-- BAC / BEM bank
insert into public.exam_bank (id, exam_type, year, session, subject_id, stream, title, statement_path, solution_path, solution_video_path, tags) values
  ('70000000-0000-4000-a000-000000000001', 'BAC', 2025, 'normal', '10000000-0000-4000-a000-000000000001', 'علوم تجريبية', 'بكالوريا 2025 — الرياضيات — علوم تجريبية', '70000000-0000-4000-a000-000000000001/demo/summary.pdf', '70000000-0000-4000-a000-000000000001/demo/summary.pdf', '70000000-0000-4000-a000-000000000001/demo/bbb.m3u8', '{الدوال,المتتاليات}'),
  ('70000000-0000-4000-a000-000000000002', 'BAC', 2024, 'normal', '10000000-0000-4000-a000-000000000001', 'رياضيات', 'بكالوريا 2024 — الرياضيات — شعبة رياضيات', '70000000-0000-4000-a000-000000000002/demo/summary.pdf', '70000000-0000-4000-a000-000000000002/demo/summary.pdf', null, '{الأعداد المركبة}'),
  ('70000000-0000-4000-a000-000000000003', 'BAC', 2024, 'normal', '10000000-0000-4000-a000-000000000002', 'علوم تجريبية', 'بكالوريا 2024 — العلوم الفيزيائية', '70000000-0000-4000-a000-000000000003/demo/summary.pdf', null, null, '{الميكانيك}'),
  ('70000000-0000-4000-a000-000000000004', 'BEM', 2025, 'normal', '10000000-0000-4000-a000-000000000001', '', 'شهادة التعليم المتوسط 2025 — الرياضيات', '70000000-0000-4000-a000-000000000004/demo/summary.pdf', '70000000-0000-4000-a000-000000000004/demo/summary.pdf', null, '{}'),
  ('70000000-0000-4000-a000-000000000005', 'BAC', 2023, 'normal', '10000000-0000-4000-a000-000000000006', 'آداب وفلسفة', 'بكالوريا 2023 — الفلسفة — آداب وفلسفة', '70000000-0000-4000-a000-000000000005/demo/summary.pdf', null, null, '{}');
insert into public.exam_bank_lessons (exam_id, lesson_id) values
  ('70000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000001'),
  ('70000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000005');
insert into storage.objects (bucket_id, name)
select 'exam-bank', p from (
  select statement_path p from public.exam_bank union select solution_path from public.exam_bank union select solution_video_path from public.exam_bank) x
where p is not null;

insert into public.notifications (user_id, type, title, body, data, created_at) values
  ('00000000-0000-4000-a000-000000000004', 'live', 'مباشر الآن: مراجعة مباشرة: الدوال الأسية', 'أ. كريم بن علي', '{"route": "/live/60000000-0000-4000-a000-000000000001"}', now() - interval '18 minutes'),
  ('00000000-0000-4000-a000-000000000004', 'payment', 'تم تفعيل اشتراكك', 'مرحباً بك في تعلّم!', '{"route": "/subscription"}', now() - interval '65 days');
