-- 0010_feeds_admin_jobs.sql — composite read APIs (home, subject, space, lesson), teacher/admin
-- dashboards, user administration, broadcast, AI context, releases, scheduled jobs.

create table public.reminder_log (
  key text primary key,
  created_at timestamptz not null default now()
);
alter table public.reminder_log enable row level security;

create or replace function private.lesson_card(p_lesson public.lessons, p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p_lesson.id, 'title', p_lesson.title, 'type', p_lesson.type, 'order_index', p_lesson.order_index,
    'is_published', p_lesson.is_published, 'duration_seconds', p_lesson.duration_seconds, 'due_at', p_lesson.due_at,
    'is_closed', p_lesson.is_closed, 'downloadable', p_lesson.downloadable, 'deleted_at', p_lesson.deleted_at,
    'state', private.deadline_state(p_lesson.id, p_uid),
    'progress', (select jsonb_build_object('percent', lp.percent, 'position', lp.position_seconds, 'completed', lp.completed_at is not null)
                 from public.lesson_progress lp where lp.user_id = p_uid and lp.lesson_id = p_lesson.id));
$$;

-- ───────────────────────── feeds ─────────────────────────
create or replace function public.get_home() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_follows boolean;
begin
  v_follows := exists (select 1 from public.subject_follows where user_id = v_uid);
  return jsonb_build_object(
    'me', public.me(),
    'lives', public.live_circles(),
    'subjects', coalesce((select jsonb_agg(x order by x.order_index, x.name_ar) from (
      select s.id, s.name_ar, s.name_fr, s.icon, s.color, s.order_index,
             exists (select 1 from public.subject_follows f where f.user_id = v_uid and f.subject_id = s.id) as followed,
             (select count(*) from public.lessons l where l.subject_id = s.id and private.lesson_visible(l.id)) as lessons,
             (select count(*) from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id
               where lp.user_id = v_uid and l.subject_id = s.id and lp.completed_at is not null and l.deleted_at is null) as completed,
             exists (select 1 from public.lessons l where l.subject_id = s.id and l.type in ('qcm', 'paper_exam') and l.due_at < now()
                     and private.lesson_visible(l.id) and private.deadline_state(l.id, v_uid) = 'late') as overdue,
             exists (select 1 from public.lessons l where l.subject_id = s.id and l.type in ('qcm', 'paper_exam')
                     and private.lesson_visible(l.id) and private.deadline_state(l.id, v_uid) = 'soon') as due_soon
      from public.subjects s
      where s.is_published and s.deleted_at is null
        and (not v_follows or exists (select 1 from public.subject_follows f where f.user_id = v_uid and f.subject_id = s.id))) x), '[]'),
    'continue', coalesce((select jsonb_agg(x) from (
      select l.id, l.title, l.type, sub.name_ar as subject_name, lp.percent, lp.position_seconds, l.duration_seconds
      from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id join public.subjects sub on sub.id = l.subject_id
      where lp.user_id = v_uid and lp.completed_at is null and private.lesson_visible(l.id)
      order by lp.updated_at desc limit 6) x), '[]'),
    'deadlines', public.my_deadlines(),
    'unread_notifications', (select count(*) from public.notifications n where n.user_id = v_uid and n.read_at is null),
    'exam_dates', private.setting('exam_dates'));
end $$;

create or replace function public.subject_page(p_subject uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); s public.subjects;
begin
  select * into s from public.subjects where id = p_subject and ((is_published and deleted_at is null) or private.is_staff());
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'subject', to_jsonb(s),
    'subscribed', private.has_active_subscription(v_uid),
    'spaces', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sp.id, 'title', sp.title, 'description', sp.description, 'is_hidden', sp.is_hidden, 'teacher_id', sp.teacher_id,
        'teacher_name', tp.display_name, 'teacher_bio', tp.bio, 'teacher_photo', tp.photo_path, 'teacher_cover', tp.cover_path,
        'lessons', (select count(*) from public.lessons l where l.space_id = sp.id and private.lesson_visible(l.id)),
        'live_now', exists (select 1 from public.live_sessions ls where ls.space_id = sp.id and ls.status = 'live'),
        'overdue', exists (select 1 from public.lessons l where l.space_id = sp.id and l.due_at < now() and private.lesson_visible(l.id)
                           and private.deadline_state(l.id, v_uid) = 'late'))
        order by sp.order_index, tp.display_name)
      from public.teacher_spaces sp join public.teacher_profiles tp on tp.user_id = sp.teacher_id
      where sp.subject_id = s.id and (not sp.is_hidden or private.can_manage_space(sp.id))), '[]'));
end $$;

create or replace function public.space_page(p_space uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); sp public.teacher_spaces; v_manage boolean;
begin
  select * into sp from public.teacher_spaces where id = p_space;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  v_manage := private.can_manage_space(p_space);
  if not v_manage and not private.space_visible(p_space) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'space', to_jsonb(sp),
    'subject', (select jsonb_build_object('id', s.id, 'name_ar', s.name_ar, 'name_fr', s.name_fr, 'icon', s.icon) from public.subjects s where s.id = sp.subject_id),
    'teacher', (select to_jsonb(tp) from public.teacher_profiles tp where tp.user_id = sp.teacher_id),
    'can_manage', v_manage,
    'subscribed', private.has_active_subscription(v_uid),
    'chapters', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'order_index', c.order_index, 'is_published', c.is_published, 'is_replays', c.is_replays,
        'deleted_at', c.deleted_at,
        'lessons', coalesce((select jsonb_agg(private.lesson_card(l, v_uid) order by l.order_index, l.created_at)
                             from public.lessons l where l.chapter_id = c.id
                               and ((v_manage and l.deleted_at is null) or private.lesson_visible(l.id))), '[]'))
        order by c.order_index, c.created_at)
      from public.chapters c where c.space_id = sp.id
        and ((v_manage and c.deleted_at is null) or (c.is_published and c.deleted_at is null))), '[]'),
    'lives', coalesce((select jsonb_agg(jsonb_build_object('id', ls.id, 'title', ls.title, 'status', ls.status, 'scheduled_at', ls.scheduled_at)
                         order by ls.scheduled_at)
                       from public.live_sessions ls where ls.space_id = sp.id and ls.status in ('scheduled', 'live')), '[]'));
end $$;

create or replace function public.lesson_page(p_lesson uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); l public.lessons; v_access boolean; v_manage boolean;
begin
  select * into l from public.lessons where id = p_lesson;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  v_manage := private.can_manage_lesson(p_lesson);
  if not v_manage and not private.lesson_visible(p_lesson) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  v_access := private.can_access_lesson_content(p_lesson);
  return jsonb_build_object(
    'lesson', to_jsonb(l) - 'search' - 'body_text' || jsonb_build_object('body_text', case when v_access then l.body_text else '' end),
    'subject', (select jsonb_build_object('id', s.id, 'name_ar', s.name_ar, 'name_fr', s.name_fr) from public.subjects s where s.id = l.subject_id),
    'space', (select jsonb_build_object('id', sp.id, 'teacher_id', sp.teacher_id, 'teacher_name', tp.display_name, 'teacher_photo', tp.photo_path)
              from public.teacher_spaces sp join public.teacher_profiles tp on tp.user_id = sp.teacher_id where sp.id = l.space_id),
    'chapter', (select jsonb_build_object('id', c.id, 'title', c.title) from public.chapters c where c.id = l.chapter_id),
    'access', v_access,
    'can_manage', v_manage,
    'subscribed', private.has_active_subscription(v_uid),
    'device_ok', private.current_device_ok(),
    'state', private.deadline_state(l.id, v_uid),
    'server_now', now(),
    'assets', case when v_access then coalesce((select jsonb_agg(to_jsonb(a) order by a.order_index, a.created_at)
                                                from public.lesson_assets a where a.lesson_id = l.id), '[]') else '[]' end,
    'progress', (select to_jsonb(lp) from public.lesson_progress lp where lp.user_id = v_uid and lp.lesson_id = l.id),
    'quiz', case when l.type = 'qcm' then jsonb_build_object(
        'questions', (select count(*) from public.quiz_questions q where q.lesson_id = l.id),
        'attempts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'score', a.score, 'max_score', a.max_score,
                       'submitted_at', a.submitted_at, 'is_late', a.is_late, 'is_practice', a.is_practice) order by a.submitted_at desc)
                     from public.quiz_attempts a where a.lesson_id = l.id and a.user_id = v_uid), '[]')) end,
    'submission', case when l.type = 'paper_exam' then (select jsonb_build_object('id', s.id, 'status', s.status, 'score', s.score,
        'submitted_at', s.submitted_at, 'is_late', s.is_late, 'graded_at', s.graded_at)
      from public.exam_submissions s where s.lesson_id = l.id and s.user_id = v_uid) end,
    'siblings', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'type', x.type) order by x.order_index, x.created_at)
                          from public.lessons x where x.chapter_id = l.chapter_id and (private.lesson_visible(x.id) or v_manage) and x.deleted_at is null), '[]'));
end $$;

-- ───────────────────────── teacher ─────────────────────────
create or replace function public.teacher_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_staff();
begin
  return jsonb_build_object(
    'profile', (select to_jsonb(tp) from public.teacher_profiles tp where tp.user_id = v_uid),
    'spaces', coalesce((select jsonb_agg(jsonb_build_object('id', sp.id, 'title', sp.title, 'is_hidden', sp.is_hidden,
        'subject_id', s.id, 'subject_name', s.name_ar, 'subject_icon', s.icon,
        'chapters', (select count(*) from public.chapters c where c.space_id = sp.id and c.deleted_at is null),
        'lessons', (select count(*) from public.lessons l where l.space_id = sp.id and l.deleted_at is null)) order by s.order_index)
      from public.teacher_spaces sp join public.subjects s on s.id = sp.subject_id
      where sp.teacher_id = v_uid or (private.is_admin() and false)), '[]'),
    'pending_grading', (select count(*) from public.exam_submissions es where es.status in ('submitted', 'in_review') and private.can_manage_lesson(es.lesson_id)),
    'upcoming_lives', coalesce((select jsonb_agg(jsonb_build_object('id', ls.id, 'title', ls.title, 'status', ls.status, 'scheduled_at', ls.scheduled_at) order by ls.scheduled_at)
      from public.live_sessions ls where ls.teacher_id = v_uid and ls.status in ('scheduled', 'live')), '[]'),
    'late_count', jsonb_array_length(public.late_students(null)),
    'trash', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'type', l.type, 'deleted_at', l.deleted_at) order by l.deleted_at desc)
      from public.lessons l where l.deleted_at is not null and private.can_manage_lesson(l.id)), '[]'));
end $$;

create or replace function public.teacher_stats(p_teacher uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_staff(); v_t uuid := coalesce(p_teacher, auth.uid());
begin
  if v_t <> v_uid and not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return jsonb_build_object(
    'teacher_id', v_t,
    'videos', (select jsonb_build_object('count', count(*), 'seconds', coalesce(sum(l.duration_seconds), 0))
               from public.lessons l join public.teacher_spaces sp on sp.id = l.space_id
               where sp.teacher_id = v_t and l.type = 'video' and l.deleted_at is null),
    'lessons', (select count(*) from public.lessons l join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t and l.deleted_at is null),
    'watch_seconds_30d', (select coalesce(sum(v.watched_seconds), 0) from public.lesson_view_days v join public.lessons l on l.id = v.lesson_id
                          join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t and v.day > (now() - interval '30 days')::date),
    'viewers_30d', (select count(distinct v.user_id) from public.lesson_view_days v join public.lessons l on l.id = v.lesson_id
                    join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t and v.day > (now() - interval '30 days')::date),
    'completion_rate', (select round(100.0 * count(*) filter (where lp.completed_at is not null) / nullif(count(*), 0), 1)
                        from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id
                        join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t),
    'live_seconds', (select coalesce(sum(extract(epoch from coalesce(ls.ended_at, now()) - ls.started_at)), 0)::bigint
                     from public.live_sessions ls where ls.teacher_id = v_t and ls.started_at is not null),
    'lives', (select count(*) from public.live_sessions ls where ls.teacher_id = v_t and ls.started_at is not null),
    'grading_hours_avg', (select round(avg(extract(epoch from es.graded_at - es.submitted_at) / 3600)::numeric, 1)
                          from public.exam_submissions es join public.lessons l on l.id = es.lesson_id
                          join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t and es.graded_at is not null),
    'pending_grading', (select count(*) from public.exam_submissions es join public.lessons l on l.id = es.lesson_id
                        join public.teacher_spaces sp on sp.id = l.space_id where sp.teacher_id = v_t and es.status in ('submitted', 'in_review')),
    'top_lessons', coalesce((select jsonb_agg(x) from (
        select l.id, l.title, l.type, coalesce(sum(v.watched_seconds), 0) as watch_seconds, count(distinct v.user_id) as viewers,
               (select round(100.0 * count(*) filter (where lp.completed_at is not null) / nullif(count(*), 0), 1)
                  from public.lesson_progress lp where lp.lesson_id = l.id) as completion_rate
        from public.lessons l join public.teacher_spaces sp on sp.id = l.space_id
        left join public.lesson_view_days v on v.lesson_id = l.id
        where sp.teacher_id = v_t and l.deleted_at is null
        group by l.id order by watch_seconds desc limit 10) x), '[]'));
end $$;

-- ───────────────────────── admin ─────────────────────────
create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'users', (select jsonb_build_object(
        'students', count(*) filter (where role = 'student'), 'teachers', count(*) filter (where role = 'teacher'),
        'admins', count(*) filter (where role = 'admin'), 'banned', count(*) filter (where is_banned),
        'deletion_requests', count(*) filter (where deletion_requested_at is not null)) from public.profiles),
    'subscriptions', jsonb_build_object(
        'active', (select count(distinct user_id) from public.subscriptions where cancelled_at is null and now() between starts_at and ends_at),
        'expiring_30d', (select count(distinct s.user_id) from public.subscriptions s where s.cancelled_at is null and s.ends_at between now() and now() + interval '30 days'
                          and not exists (select 1 from public.subscriptions s2 where s2.user_id = s.user_id and s2.cancelled_at is null and s2.ends_at > now() + interval '30 days'))),
    'payments', jsonb_build_object(
        'pending', (select count(*) from public.payments where status = 'pending'),
        'oldest_pending_at', (select min(created_at) from public.payments where status = 'pending')),
    'revenue', jsonb_build_object(
        'month', (select coalesce(sum(amount_dzd), 0) from public.payments where status = 'approved' and reviewed_at >= date_trunc('month', now())),
        'year', (select coalesce(sum(amount_dzd), 0) from public.payments where status = 'approved' and reviewed_at >= date_trunc('year', now())),
        'total', (select coalesce(sum(amount_dzd), 0) from public.payments where status = 'approved'),
        'by_month', coalesce((select jsonb_agg(jsonb_build_object('month', m, 'amount', a) order by m) from (
            select to_char(date_trunc('month', reviewed_at), 'YYYY-MM') as m, sum(amount_dzd) as a
            from public.payments where status = 'approved' and reviewed_at > now() - interval '12 months' group by 1) x), '[]')),
    'content', jsonb_build_object(
        'videos', (select count(*) from public.lessons where type = 'video' and deleted_at is null),
        'video_seconds', (select coalesce(sum(duration_seconds), 0) from public.lessons where type = 'video' and deleted_at is null),
        'lessons', (select count(*) from public.lessons where deleted_at is null),
        'completion_rate', (select round(100.0 * count(*) filter (where completed_at is not null) / nullif(count(*), 0), 1) from public.lesson_progress)),
    'live_hours_by_teacher', coalesce((select jsonb_agg(x) from (
        select ls.teacher_id, max(ls.teacher_name) as teacher_name,
               round((sum(extract(epoch from coalesce(ls.ended_at, now()) - ls.started_at)) / 3600)::numeric, 1) as hours, count(*) as lives
        from public.live_sessions ls where ls.started_at is not null group by ls.teacher_id) x), '[]'),
    'grading_speed_by_teacher', coalesce((select jsonb_agg(x) from (
        select sp.teacher_id, tp.display_name as teacher_name,
               round(avg(extract(epoch from es.graded_at - es.submitted_at) / 3600)::numeric, 1) as hours_avg,
               count(*) filter (where es.status in ('submitted', 'in_review')) as pending
        from public.exam_submissions es join public.lessons l on l.id = es.lesson_id
        join public.teacher_spaces sp on sp.id = l.space_id join public.teacher_profiles tp on tp.user_id = sp.teacher_id
        group by sp.teacher_id, tp.display_name) x), '[]'),
    'top_lessons', coalesce((select jsonb_agg(x) from (
        select l.id, l.title, l.type, sub.name_ar as subject_name, sum(v.watched_seconds) as watch_seconds, count(distinct v.user_id) as viewers,
               (select round(100.0 * count(*) filter (where lp.completed_at is not null) / nullif(count(*), 0), 1)
                  from public.lesson_progress lp where lp.lesson_id = l.id) as completion_rate
        from public.lesson_view_days v join public.lessons l on l.id = v.lesson_id join public.subjects sub on sub.id = l.subject_id
        where v.day > (now() - interval '30 days')::date and l.deleted_at is null
        group by l.id, sub.name_ar order by watch_seconds desc limit 10) x), '[]'),
    'late_students', (select count(distinct f.user_id)
        from public.lessons l join public.subject_follows f on f.subject_id = l.subject_id
        where l.type in ('qcm', 'paper_exam') and l.due_at < now() and l.deleted_at is null and l.is_published
          and private.has_active_subscription(f.user_id) and private.deadline_state(l.id, f.user_id) = 'late'),
    'open_reports', (select count(*) from public.message_reports where status = 'open'),
    'pending_chat_requests', (select count(*) from public.chat_requests where status = 'pending'),
    'server_now', now());
end $$;

create or replace function public.admin_users(p_q text default null, p_role text default null, p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(x) from (
    select p.id, p.full_name, p.phone, p.role, p.level, p.wilaya, p.is_banned, p.created_at, p.deletion_requested_at,
           u.email, private.has_active_subscription(p.id) as subscribed,
           (select count(*) from public.devices d where d.user_id = p.id and d.revoked_at is null) as devices
    from public.profiles p join auth.users u on u.id = p.id
    where (p_role is null or p.role::text = p_role)
      and (p_q is null or p.full_name ilike '%' || p_q || '%' or u.email ilike '%' || p_q || '%' or p.phone like '%' || p_q || '%')
    order by p.created_at desc limit least(p_limit, 200) offset greatest(p_offset, 0)) x), '[]');
end $$;

create or replace function public.admin_user_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'profile', (select to_jsonb(p) || jsonb_build_object('email', u.email) from public.profiles p join auth.users u on u.id = p.id where p.id = p_user),
    'subscribed', private.has_active_subscription(p_user),
    'subscriptions', coalesce((select jsonb_agg(to_jsonb(s) order by s.ends_at desc) from public.subscriptions s where s.user_id = p_user), '[]'),
    'payments', coalesce((select jsonb_agg(to_jsonb(pm) order by pm.created_at desc) from public.payments pm where pm.user_id = p_user), '[]'),
    'devices', coalesce((select jsonb_agg(to_jsonb(d) order by d.last_seen_at desc) from public.devices d where d.user_id = p_user), '[]'),
    'teacher', (select to_jsonb(tp) from public.teacher_profiles tp where tp.user_id = p_user));
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role public.user_role, p_display_name text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'CANNOT_CHANGE_OWN_ROLE' using errcode = '42501'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if p_role = 'teacher' then
    insert into public.teacher_profiles (user_id, display_name)
    values (p_user, coalesce(nullif(btrim(p_display_name), ''), private.user_display_name(p_user)))
    on conflict (user_id) do update set display_name = coalesce(nullif(btrim(p_display_name), ''), public.teacher_profiles.display_name);
  end if;
  perform private.audit('user.set_role', 'profiles', p_user::text, jsonb_build_object('role', p_role));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_ban_user(p_user uuid, p_ban boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'CANNOT_BAN_SELF' using errcode = '42501'; end if;
  update public.profiles set is_banned = p_ban where id = p_user;
  if p_ban then
    for r in select id, session_id from public.devices where user_id = p_user and revoked_at is null loop
      update public.devices set revoked_at = now() where id = r.id;
      begin delete from auth.sessions where user_id = p_user; exception when others then null; end;
    end loop;
  end if;
  perform private.audit(case when p_ban then 'user.ban' else 'user.unban' end, 'profiles', p_user::text);
  return jsonb_build_object('ok', true);
end $$;

-- Erase personal data on request; payments are kept for accounting but anonymised. Returns storage paths to remove.
create or replace function public.admin_delete_user_data(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_paths jsonb;
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'CANNOT_DELETE_SELF' using errcode = '42501'; end if;
  select coalesce(jsonb_agg('submissions/' || sp.path), '[]') into v_paths
  from public.submission_pages sp join public.exam_submissions es on es.id = sp.submission_id where es.user_id = p_user;
  update public.payments set user_id = null, payer_name = '' where user_id = p_user;
  perform private.audit('user.delete_data', 'profiles', p_user::text);
  begin
    delete from auth.users where id = p_user;          -- cascades to profiles and all owned rows
  exception when others then
    delete from public.profiles where id = p_user;
  end;
  return jsonb_build_object('ok', true, 'paths', v_paths);
end $$;

-- audience: all | students | subscribers | free | teachers | subject
create or replace function public.broadcast_notification(p_audience text, p_subject uuid, p_title text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_n int := 0;
begin
  perform private.require_admin();
  if nullif(btrim(p_title), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  for r in select p.id from public.profiles p where not p.is_banned and case p_audience
      when 'all' then true
      when 'students' then p.role = 'student'
      when 'subscribers' then p.role = 'student' and private.has_active_subscription(p.id)
      when 'free' then p.role = 'student' and not private.has_active_subscription(p.id)
      when 'teachers' then p.role = 'teacher'
      when 'subject' then exists (select 1 from public.subject_follows f where f.user_id = p.id and f.subject_id = p_subject)
      else false end
  loop
    perform private.notify(r.id, 'general', p_title, coalesce(p_body, ''), jsonb_build_object('broadcast', true));
    v_n := v_n + 1;
  end loop;
  perform private.audit('notification.broadcast', 'notifications', null, jsonb_build_object('audience', p_audience, 'title', p_title, 'count', v_n));
  return jsonb_build_object('ok', true, 'recipients', v_n);
end $$;

-- ───────────────────────── AI ─────────────────────────
-- Data the AI assistant may use, scoped by role (teacher = own spaces only). Called with the user's JWT.
create or replace function public.ai_context() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_staff(); v_admin boolean := private.is_admin();
begin
  return jsonb_build_object(
    'role', case when v_admin then 'admin' else 'teacher' end,
    'generated_at', now(),
    'teacher_stats', case when v_admin then null else public.teacher_stats(v_uid) end,
    'platform', case when v_admin then public.admin_dashboard() end,
    'lessons', coalesce((select jsonb_agg(x) from (
        select l.id, l.title, l.type, sub.name_ar as subject, l.due_at, l.is_published,
               (select coalesce(sum(v.watched_seconds), 0) from public.lesson_view_days v where v.lesson_id = l.id) as watch_seconds,
               (select count(distinct v.user_id) from public.lesson_view_days v where v.lesson_id = l.id) as viewers,
               (select round(avg(a.score / nullif(a.max_score, 0)) * 100, 1) from public.quiz_attempts a where a.lesson_id = l.id and not a.is_practice) as quiz_avg_pct,
               (select count(*) from public.exam_submissions es where es.lesson_id = l.id) as submissions
        from public.lessons l join public.subjects sub on sub.id = l.subject_id
        where l.deleted_at is null and private.can_manage_lesson(l.id)
        order by l.created_at desc limit 150) x), '[]'),
    'late_students', (select coalesce(jsonb_agg(x), '[]') from (select * from jsonb_array_elements(public.late_students(null)) limit 200) t(x)),
    'grading_queue', (select coalesce(jsonb_agg(x), '[]') from (select * from jsonb_array_elements(public.grading_queue(null)) limit 100) t(x)));
end $$;

create or replace function public.ai_log(p_question text, p_answer text, p_meta jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_staff();
begin
  insert into public.ai_messages (user_id, role, content, meta) values
    (v_uid, 'user', left(p_question, 20000), '{}'), (v_uid, 'assistant', left(p_answer, 20000), coalesce(p_meta, '{}'));
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── releases ─────────────────────────
create or replace function public.latest_release(p_platform text, p_channel text default 'stable') returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(r) from public.releases r
  where r.platform = p_platform and r.channel = p_channel and r.is_active
  order by r.version_code desc limit 1;
$$;

create or replace function public.release_history(p_platform text, p_channel text default 'stable') returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('version', r.version, 'notes', r.notes, 'published_at', r.published_at, 'is_active', r.is_active)
                            order by r.version_code desc), '[]'::jsonb)
  from public.releases r where r.platform = p_platform and r.channel = p_channel and (r.is_active or private.is_admin());
$$;

create or replace function public.release_register(p_platform text, p_channel text, p_version text, p_version_code int, p_url text,
                                                   p_sha256 text, p_size bigint, p_signature text, p_notes text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and current_setting('app.internal', true) is distinct from 'on' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  insert into public.releases (platform, channel, version, version_code, url, sha256, size_bytes, signature, notes)
  values (p_platform, p_channel, p_version, p_version_code, p_url, p_sha256, p_size, p_signature, coalesce(p_notes, ''))
  on conflict (platform, channel, version) do update set url = excluded.url, sha256 = excluded.sha256, size_bytes = excluded.size_bytes,
    signature = excluded.signature, notes = excluded.notes, is_active = true, version_code = excluded.version_code;
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── scheduled jobs ─────────────────────────
create or replace function private.remind_once(p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.reminder_log (key) values (p_key);
  return true;
exception when unique_violation then
  return false;
end $$;

create or replace function public.run_scheduled_jobs() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_sent int := 0;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and current_setting('app.internal', true) is distinct from 'on' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- deadline reminders (24h, 3h) and "now late" notices
  for r in
    select l.id as lesson_id, l.title, l.due_at, f.user_id,
           case when l.due_at <= now() then 'late' when l.due_at - now() <= interval '3 hours' then '3h' else '24h' end as kind
    from public.lessons l join public.subject_follows f on f.subject_id = l.subject_id
    where l.type in ('qcm', 'paper_exam') and l.is_published and l.deleted_at is null and not l.is_closed
      and l.due_at between now() - interval '1 hour' and now() + interval '24 hours'
      and private.has_active_subscription(f.user_id)
      and private.deadline_state(l.id, f.user_id) in ('open', 'soon', 'late')
  loop
    if private.remind_once('deadline:' || r.kind || ':' || r.lesson_id || ':' || r.user_id) then
      perform private.notify(r.user_id, 'test',
        case r.kind when 'late' then 'انتهى الأجل: ' when '3h' then 'باقي أقل من 3 ساعات: ' else 'آخر أجل غداً: ' end || r.title,
        'الأجل: ' || to_char(r.due_at at time zone 'Africa/Algiers', 'YYYY-MM-DD HH24:MI'),
        jsonb_build_object('lesson_id', r.lesson_id, 'route', '/lessons/' || r.lesson_id));
      v_sent := v_sent + 1;
    end if;
  end loop;

  -- live starting within 15 minutes
  for r in select * from public.live_sessions where status = 'scheduled' and not notified_soon
             and scheduled_at between now() and now() + interval '15 minutes' loop
    update public.live_sessions set notified_soon = true where id = r.id;
    perform private.notify(f.user_id, 'live', 'اللايف يبدأ قريباً: ' || r.title, r.teacher_name, jsonb_build_object('route', '/live/' || r.id))
    from public.subject_follows f where f.subject_id = r.subject_id;
  end loop;

  -- renewal reminders: 14 days, 3 days, expired (only when no later subscription exists)
  for r in
    select s.id, s.user_id, s.ends_at,
           case when s.ends_at <= now() then 'expired' when s.ends_at - now() <= interval '3 days' then '3d' else '14d' end as kind
    from public.subscriptions s
    where s.cancelled_at is null and s.ends_at between now() - interval '2 days' and now() + interval '14 days'
      and not exists (select 1 from public.subscriptions s2 where s2.user_id = s.user_id and s2.cancelled_at is null and s2.ends_at > s.ends_at)
  loop
    if private.remind_once('renew:' || r.kind || ':' || r.id) then
      perform private.notify(r.user_id, 'renewal',
        case r.kind when 'expired' then 'انتهى اشتراكك' when '3d' then 'اشتراكك ينتهي خلال 3 أيام' else 'اشتراكك ينتهي خلال أسبوعين' end,
        'جدّد اشتراكك للاستمرار في الوصول إلى الدروس.', jsonb_build_object('route', '/subscription'));
      v_sent := v_sent + 1;
    end if;
  end loop;

  -- housekeeping & retention
  update public.game_matches set status = 'abandoned', ended_at = now() where status = 'active' and started_at < now() - interval '30 minutes';
  delete from public.game_queue where enqueued_at < now() - interval '2 minutes';
  delete from public.game_rounds where match_id in (select id from public.game_matches where ended_at < now() - interval '60 days');
  delete from public.game_answers where answered_at < now() - interval '60 days';
  update public.live_sessions set status = 'ended', ended_at = now() where status = 'live' and started_at < now() - interval '6 hours';
  delete from public.notifications where created_at < now() - interval '90 days';
  delete from public.messages where created_at < now() - interval '12 months';
  delete from public.live_messages where created_at < now() - interval '6 months';
  delete from public.audit_log where created_at < now() - interval '24 months';
  delete from public.reminder_log where created_at < now() - interval '30 days';
  delete from public.client_errors where created_at < now() - interval '90 days';

  return jsonb_build_object('ok', true, 'reminders', v_sent, 'ran_at', now());
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
