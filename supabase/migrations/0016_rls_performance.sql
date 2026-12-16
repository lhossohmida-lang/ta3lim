-- 0016_rls_performance.sql — row level security and foreign keys tuned for scale (D-050).
--
-- Found by the Supabase performance advisor on the production project (2026-12-15).
-- Nothing here changes who can read or write which row; tests/db/rls.test.ts checks the
-- rules below and the behaviour of every policy that was split or merged.
--
-- 1. Statement-constant calls run once per statement, not once per row.
--    A bare auth.uid() or private.is_admin() in a policy is evaluated for every row the
--    query touches. Written as (select auth.uid()) it becomes an init plan that runs once.
--    This covers auth.uid() and the argument-free role helpers (is_admin, is_staff).
--    Helpers that take a column, such as private.can_manage_lesson(lesson_id), depend on
--    the row and stay as they are.
-- 2. One permissive policy per table, role and action.
--    A FOR ALL "write" policy also applies to SELECT, so these tables ran two policies on
--    every read. Each write policy is split into INSERT, UPDATE and DELETE. Every split
--    table's select policy already admits the writers (can_manage_space is in
--    chapters_select, is_staff() includes is_admin(), can_access_lesson_content() starts
--    with can_manage_lesson()), so reads are unchanged. The two profiles UPDATE policies
--    become one with the same OR-ed conditions, which is how Postgres combined them.
-- 3. Every foreign key has an index that starts with its column: lookups by owner, and the
--    ON DELETE action when a profile, lesson or subject is removed. Columns that are often
--    empty (who reviewed, who deleted, ...) get a partial index without the NULL rows.
--
-- Scope: tables in public. Policies on storage.objects check one object per request and
-- keep their form.

-- ───────────────────────── 1. once-per-statement calls ─────────────────────────

alter policy ai_messages_select on public.ai_messages
  using (user_id = (select auth.uid()));

alter policy settings_select on public.app_settings
  using (is_public or (select private.is_admin()));
alter policy settings_update on public.app_settings
  using ((select private.is_admin())) with check ((select private.is_admin()));

alter policy exemptions_select on public.assessment_exemptions
  using (user_id = (select auth.uid()) or private.can_manage_lesson(lesson_id));

alter policy audit_select on public.audit_log
  using ((select private.is_admin()));

alter policy chat_requests_select on public.chat_requests
  using (student_id = (select auth.uid()) or (select private.is_admin()));

alter policy client_errors_insert on public.client_errors
  with check (user_id = (select auth.uid()));
alter policy client_errors_select on public.client_errors
  using ((select private.is_admin()));

alter policy reads_select on public.conversation_reads
  using (user_id = (select auth.uid()));

alter policy conversations_select on public.conversations
  using (student_id = (select auth.uid()) or teacher_id = (select auth.uid())
         or (select private.is_admin()));

alter policy devices_select on public.devices
  using (user_id = (select auth.uid()) or (select private.is_admin()));

alter policy submissions_select on public.exam_submissions
  using (user_id = (select auth.uid()) or private.can_manage_lesson(lesson_id));

alter policy game_bank_admin on public.game_bank
  using ((select private.is_admin())) with check ((select private.is_admin()));

alter policy progress_select on public.lesson_progress
  using (user_id = (select auth.uid()) or private.can_manage_lesson(lesson_id));

alter policy view_days_select on public.lesson_view_days
  using (user_id = (select auth.uid()) or private.can_manage_lesson(lesson_id));

alter policy lessons_delete on public.lessons
  using ((select private.is_admin()));

alter policy live_messages_insert on public.live_messages
  with check (user_id = (select auth.uid()));

alter policy live_mutes_select on public.live_mutes
  using (user_id = (select auth.uid()) or private.can_moderate_live(live_id));

alter policy live_presence_select on public.live_presence
  using (user_id = (select auth.uid()) or private.can_moderate_live(live_id));

alter policy reports_select on public.message_reports
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));

alter policy messages_insert on public.messages
  with check (sender_id = (select auth.uid()));
alter policy messages_select on public.messages
  using ((private.in_conversation(conversation_id) and deleted_at is null)
         or (select private.is_admin()));

alter policy prefs_select on public.notification_prefs
  using (user_id = (select auth.uid()));
alter policy prefs_update on public.notification_prefs
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter policy notifications_select on public.notifications
  using (user_id = (select auth.uid()));
alter policy notifications_update on public.notifications
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy notifications_delete on public.notifications
  using (user_id = (select auth.uid()));

alter policy licenses_select on public.offline_licenses
  using (user_id = (select auth.uid()) or (select private.is_admin()));

alter policy payments_select on public.payments
  using (user_id = (select auth.uid()) or (select private.is_admin()));

alter policy profiles_select on public.profiles
  using (id = (select auth.uid()) or (select private.is_admin()));

alter policy push_tokens_all on public.push_tokens
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter policy attempts_select on public.quiz_attempts
  using (user_id = (select auth.uid()) or private.can_manage_lesson(lesson_id));

alter policy releases_select on public.releases
  using (is_active or (select private.is_admin()));
alter policy releases_admin on public.releases
  using ((select private.is_admin())) with check ((select private.is_admin()));

alter policy search_history_select on public.search_history
  using (user_id = (select auth.uid()));
alter policy search_history_insert on public.search_history
  with check (user_id = (select auth.uid()));
alter policy search_history_delete on public.search_history
  using (user_id = (select auth.uid()));

alter policy follows_select on public.subject_follows
  using (user_id = (select auth.uid()));
alter policy follows_insert on public.subject_follows
  with check (user_id = (select auth.uid()));
alter policy follows_delete on public.subject_follows
  using (user_id = (select auth.uid()));

alter policy pages_select on public.submission_pages
  using (exists (select 1 from public.exam_submissions s
                 where s.id = submission_pages.submission_id
                   and (s.user_id = (select auth.uid()) or private.can_manage_lesson(s.lesson_id))));

alter policy subscriptions_select on public.subscriptions
  using (user_id = (select auth.uid()) or (select private.is_admin()));

alter policy teacher_profiles_update on public.teacher_profiles
  using (user_id = (select auth.uid()) or (select private.is_admin()))
  with check (user_id = (select auth.uid()) or (select private.is_admin()));
alter policy teacher_profiles_insert on public.teacher_profiles
  with check ((select private.is_admin()));
alter policy teacher_profiles_delete on public.teacher_profiles
  using ((select private.is_admin()));

alter policy spaces_select on public.teacher_spaces
  using (private.space_visible(id) or teacher_id = (select auth.uid()) or (select private.is_admin()));
alter policy spaces_insert on public.teacher_spaces
  with check ((select private.is_admin()));
alter policy spaces_delete on public.teacher_spaces
  using ((select private.is_admin()));

-- ───────────────────────── 2. one permissive policy per action ─────────────────────────

-- profiles: self (not banned) or admin may update; the guard trigger still locks role,
-- ban and phone for non-admins.
drop policy profiles_update_self on public.profiles;
drop policy profiles_update_admin on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((id = (select auth.uid()) and not is_banned) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

-- subjects: published for everyone signed in, everything for staff; admins write.
alter policy subjects_select on public.subjects
  using ((is_published and deleted_at is null) or (select private.is_staff()));
drop policy subjects_write on public.subjects;
create policy subjects_insert on public.subjects for insert to authenticated
  with check ((select private.is_admin()));
create policy subjects_update on public.subjects for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy subjects_delete on public.subjects for delete to authenticated
  using ((select private.is_admin()));

-- chapters: the space owner (or an admin) writes; chapters_select keeps its form.
drop policy chapters_write on public.chapters;
create policy chapters_insert on public.chapters for insert to authenticated
  with check (private.can_manage_space(space_id));
create policy chapters_update on public.chapters for update to authenticated
  using (private.can_manage_space(space_id)) with check (private.can_manage_space(space_id));
create policy chapters_delete on public.chapters for delete to authenticated
  using (private.can_manage_space(space_id));

-- lesson_assets: whoever manages the lesson writes; assets_select keeps its form.
drop policy assets_write on public.lesson_assets;
create policy assets_insert on public.lesson_assets for insert to authenticated
  with check (private.can_manage_lesson(lesson_id));
create policy assets_update on public.lesson_assets for update to authenticated
  using (private.can_manage_lesson(lesson_id)) with check (private.can_manage_lesson(lesson_id));
create policy assets_delete on public.lesson_assets for delete to authenticated
  using (private.can_manage_lesson(lesson_id));

-- exam_bank: everyone signed in reads what is not deleted, admins read all and write.
alter policy bank_select on public.exam_bank
  using (deleted_at is null or (select private.is_admin()));
drop policy bank_write on public.exam_bank;
create policy bank_insert on public.exam_bank for insert to authenticated
  with check ((select private.is_admin()));
create policy bank_update on public.exam_bank for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy bank_delete on public.exam_bank for delete to authenticated
  using ((select private.is_admin()));

-- exam_bank_lessons: readable by everyone signed in; admins write.
drop policy bank_lessons_write on public.exam_bank_lessons;
create policy bank_lessons_insert on public.exam_bank_lessons for insert to authenticated
  with check ((select private.is_admin()));
create policy bank_lessons_update on public.exam_bank_lessons for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy bank_lessons_delete on public.exam_bank_lessons for delete to authenticated
  using ((select private.is_admin()));

-- ───────────────────────── 3. an index for every foreign key ─────────────────────────

create index assessment_exemptions_user_id_idx on public.assessment_exemptions (user_id);
create index chat_requests_subject_id_idx on public.chat_requests (subject_id);
create index chat_requests_teacher_id_idx on public.chat_requests (teacher_id);
create index conversation_reads_user_id_idx on public.conversation_reads (user_id);
create index conversations_teacher_id_idx on public.conversations (teacher_id);
create index exam_bank_subject_id_idx on public.exam_bank (subject_id);
create index exam_bank_lessons_lesson_id_idx on public.exam_bank_lessons (lesson_id);
create index exam_submissions_user_id_idx on public.exam_submissions (user_id);
create index game_answers_player_id_idx on public.game_answers (player_id);
create index lessons_space_id_idx on public.lessons (space_id);
create index live_messages_user_id_idx on public.live_messages (user_id);
create index live_mutes_user_id_idx on public.live_mutes (user_id);
create index live_presence_user_id_idx on public.live_presence (user_id);
create index live_sessions_space_id_idx on public.live_sessions (space_id);
create index live_sessions_subject_id_idx on public.live_sessions (subject_id);
create index live_sessions_teacher_id_idx on public.live_sessions (teacher_id);
create index message_reports_reporter_id_idx on public.message_reports (reporter_id);
create index messages_sender_id_idx on public.messages (sender_id);
create index offline_licenses_lesson_id_idx on public.offline_licenses (lesson_id);
create index user_badges_badge_key_idx on public.user_badges (badge_key);

-- Often empty: only the rows that point somewhere are indexed.
create index app_settings_updated_by_idx on public.app_settings (updated_by) where updated_by is not null;
create index assessment_exemptions_created_by_idx on public.assessment_exemptions (created_by) where created_by is not null;
create index audit_log_actor_id_idx on public.audit_log (actor_id) where actor_id is not null;
create index chat_requests_reviewed_by_idx on public.chat_requests (reviewed_by) where reviewed_by is not null;
create index client_errors_user_id_idx on public.client_errors (user_id) where user_id is not null;
create index conversations_request_id_idx on public.conversations (request_id) where request_id is not null;
create index exam_submissions_graded_by_idx on public.exam_submissions (graded_by) where graded_by is not null;
create index game_matches_ghost_of_idx on public.game_matches (ghost_of) where ghost_of is not null;
create index lessons_created_by_idx on public.lessons (created_by) where created_by is not null;
create index lessons_deleted_by_idx on public.lessons (deleted_by) where deleted_by is not null;
create index live_messages_deleted_by_idx on public.live_messages (deleted_by) where deleted_by is not null;
create index live_mutes_created_by_idx on public.live_mutes (created_by) where created_by is not null;
create index live_sessions_replay_lesson_id_idx on public.live_sessions (replay_lesson_id) where replay_lesson_id is not null;
create index message_reports_resolved_by_idx on public.message_reports (resolved_by) where resolved_by is not null;
create index payments_reviewed_by_idx on public.payments (reviewed_by) where reviewed_by is not null;
create index payments_subscription_id_idx on public.payments (subscription_id) where subscription_id is not null;
create index subscriptions_created_by_idx on public.subscriptions (created_by) where created_by is not null;
