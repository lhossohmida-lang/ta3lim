-- Add real dashboard summaries while keeping the established RPC payloads intact.
create or replace function private.require_teacher() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_signed_in();
  if private.role() = 'admin' and not private.is_admin() then
    raise exception 'MFA_REQUIRED' using errcode = '42501';
  end if;
  if not private.is_teacher() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return auth.uid();
end $$;
revoke all on function private.require_teacher() from public, anon;
grant execute on function private.require_teacher() to authenticated, service_role;

alter function public.teacher_dashboard() rename to teacher_dashboard_legacy;
revoke all on function public.teacher_dashboard_legacy() from public, anon, authenticated;

create or replace function public.teacher_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_teacher();
  v_base jsonb;
begin
  v_base := public.teacher_dashboard_legacy();
  return v_base || jsonb_build_object(
    'active_students_30d', (select count(distinct v.user_id)
      from public.lesson_view_days v
      join public.profiles p on p.id = v.user_id and p.role = 'student'
      join public.lessons l on l.id = v.lesson_id
      join public.teacher_spaces sp on sp.id = l.space_id
      where sp.teacher_id = v_uid and v.day >= current_date - 29),
    'published_lessons', (select count(*) from public.lessons l
      join public.teacher_spaces sp on sp.id = l.space_id
      where sp.teacher_id = v_uid and l.is_published and l.deleted_at is null),
    'weekly_watch', coalesce((select jsonb_agg(jsonb_build_object(
        'day', days.day::date, 'viewers', coalesce(w.viewers, 0), 'seconds', coalesce(w.seconds, 0))
        order by days.day)
      from generate_series(current_date - 6, current_date, interval '1 day') days(day)
      left join (
        select v.day, count(distinct v.user_id) as viewers, coalesce(sum(v.watched_seconds), 0)::bigint as seconds
        from public.lesson_view_days v
        join public.profiles p on p.id = v.user_id and p.role = 'student'
        join public.lessons l on l.id = v.lesson_id
        join public.teacher_spaces sp on sp.id = l.space_id
        where sp.teacher_id = v_uid and v.day >= current_date - 6
        group by v.day) w on w.day = days.day::date), '[]'),
    'recent_activity', coalesce((select jsonb_agg(jsonb_build_object(
        'kind', x.kind, 'title', x.title, 'occurred_at', x.occurred_at, 'href', x.href)
        order by x.occurred_at desc)
      from (select activity.* from (
          select 'lesson'::text as kind, l.title, l.created_at as occurred_at,
                 '/teacher/lessons/' || l.id::text as href
          from public.lessons l join public.teacher_spaces sp on sp.id = l.space_id
          where sp.teacher_id = v_uid and l.deleted_at is null
          union all
          select 'submission'::text as kind, l.title, es.submitted_at as occurred_at,
                 '/teacher/grading/' || es.id::text as href
          from public.exam_submissions es join public.lessons l on l.id = es.lesson_id
          join public.teacher_spaces sp on sp.id = l.space_id
          where sp.teacher_id = v_uid and es.submitted_at is not null
        ) activity order by activity.occurred_at desc limit 8) x), '[]')
  );
end $$;
revoke all on function public.teacher_dashboard() from public, anon;
grant execute on function public.teacher_dashboard() to authenticated, service_role;

alter function public.admin_dashboard() rename to admin_dashboard_legacy;
revoke all on function public.admin_dashboard_legacy() from public, anon, authenticated;

create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_data jsonb;
  v_revenue jsonb;
  v_previous numeric;
  v_growth numeric;
  v_month numeric;
begin
  perform private.require_admin();
  v_data := public.admin_dashboard_legacy();
  v_revenue := v_data -> 'revenue';
  v_month := coalesce((v_revenue ->> 'month')::numeric, 0);
  select coalesce(sum(p.amount_dzd), 0)::numeric into v_previous
  from public.payments p
  where p.status = 'approved'
    and p.reviewed_at >= date_trunc('month', now()) - interval '1 month'
    and p.reviewed_at < date_trunc('month', now());
  v_growth := case when v_previous > 0
    then round((v_month - v_previous) * 100 / v_previous, 1)
    else null end;
  v_revenue := v_revenue || jsonb_build_object(
    'previous_month', v_previous,
    'growth_percent', v_growth);
  return v_data || jsonb_build_object(
    'revenue', v_revenue,
    'recent_users', coalesce((select jsonb_agg(x order by x.created_at desc) from (
      select p.id, p.full_name, p.role, p.created_at
      from public.profiles p order by p.created_at desc limit 5) x), '[]'),
    'pending_payments', coalesce((select jsonb_agg(x order by x.created_at asc) from (
      select pm.id, pm.user_id, p.full_name, pm.amount_dzd, pm.created_at
      from public.payments pm left join public.profiles p on p.id = pm.user_id
      where pm.status = 'pending' order by pm.created_at asc limit 5) x), '[]')
  );
end $$;
revoke all on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated, service_role;
