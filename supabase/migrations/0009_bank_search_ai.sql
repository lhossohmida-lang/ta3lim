-- 0009_bank_search_ai.sql — BAC/BEM bank, search & recommendations, AI context, offline licenses, releases.

create table public.exam_bank (
  id uuid primary key default gen_random_uuid(),
  exam_type text not null check (exam_type in ('BAC', 'BEM')),
  year int not null check (year between 1990 and 2100),
  session text not null default 'normal' check (session in ('normal', 'rattrapage', 'blanc')),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  stream text not null default '' check (char_length(stream) <= 60),
  title text not null check (char_length(title) between 1 and 200),
  statement_path text,
  solution_path text,
  solution_video_path text,
  downloadable boolean not null default true,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  search tsvector generated always as (
    to_tsvector('simple'::regconfig, private.ar_normalize(title || ' ' || stream || ' ' || exam_type || ' ' || year::text))
  ) stored
);
create index exam_bank_filter_idx on public.exam_bank (exam_type, subject_id, year desc);
create index exam_bank_search_idx on public.exam_bank using gin (search);

create table public.exam_bank_lessons (
  exam_id uuid not null references public.exam_bank (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  primary key (exam_id, lesson_id)
);

create table public.search_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  query text not null check (char_length(query) between 1 and 120),
  created_at timestamptz not null default now()
);
create index search_history_user_idx on public.search_history (user_id, created_at desc);

create table public.ai_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 20000),
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index ai_messages_user_idx on public.ai_messages (user_id, created_at desc);

create table public.offline_licenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  unique (user_id, device_id, lesson_id)
);

create table public.releases (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('android', 'windows', 'web')),
  channel text not null default 'stable' check (channel in ('stable', 'beta')),
  version text not null check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  version_code int not null,
  url text,
  sha256 text,
  size_bytes bigint,
  signature text,
  notes text not null default '',
  is_active boolean not null default true,
  published_at timestamptz not null default now(),
  unique (platform, channel, version)
);

-- trim search history to the latest 50 entries per user
create or replace function private.search_history_trim() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_history where user_id = new.user_id and id not in (
    select id from public.search_history where user_id = new.user_id order by created_at desc limit 50);
  return null;
end $$;
create trigger search_history_trim after insert on public.search_history for each row execute function private.search_history_trim();

alter table public.exam_bank enable row level security;
alter table public.exam_bank_lessons enable row level security;
alter table public.search_history enable row level security;
alter table public.ai_messages enable row level security;
alter table public.offline_licenses enable row level security;
alter table public.releases enable row level security;

-- Bank metadata visible to signed-in users (locked for free users); files need a subscription (storage policy).
create policy bank_select on public.exam_bank for select to authenticated using (deleted_at is null or private.is_admin());
create policy bank_write on public.exam_bank for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy bank_lessons_select on public.exam_bank_lessons for select to authenticated using (true);
create policy bank_lessons_write on public.exam_bank_lessons for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy search_history_select on public.search_history for select to authenticated using (user_id = auth.uid());
create policy search_history_insert on public.search_history for insert to authenticated with check (user_id = auth.uid());
create policy search_history_delete on public.search_history for delete to authenticated using (user_id = auth.uid());
create policy ai_messages_select on public.ai_messages for select to authenticated using (user_id = auth.uid());
create policy licenses_select on public.offline_licenses for select to authenticated using (user_id = auth.uid() or private.is_admin());
create policy releases_select on public.releases for select to anon, authenticated using (is_active or private.is_admin());
create policy releases_admin on public.releases for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- ───────────────────────── search ─────────────────────────
create or replace function private.tsquery_of(p_q text) returns tsquery
language sql immutable set search_path = '' as $$
  select case when btrim(coalesce(p_q, '')) = '' then null else
    to_tsquery('simple'::regconfig, array_to_string(array(
      select regexp_replace(w, '[^[:alnum:]ء-ي]', '', 'g') || ':*'
      from unnest(string_to_array(private.ar_normalize(btrim(p_q)), ' ')) w
      where regexp_replace(w, '[^[:alnum:]ء-ي]', '', 'g') <> ''), ' & ')) end;
$$;

create or replace function public.search_all(p_q text, p_subject uuid default null, p_types text[] default null, p_save boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_tsq tsquery; v_norm text := private.ar_normalize(btrim(coalesce(p_q, '')));
begin
  if char_length(v_norm) < 2 then return jsonb_build_object('subjects', '[]'::jsonb, 'lessons', '[]'::jsonb, 'bank', '[]'::jsonb); end if;
  v_tsq := private.tsquery_of(p_q);
  if p_save then insert into public.search_history (user_id, query) values (v_uid, left(btrim(p_q), 120)); end if;
  return jsonb_build_object(
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name_ar', s.name_ar, 'name_fr', s.name_fr, 'icon', s.icon))
      from public.subjects s where s.is_published and s.deleted_at is null
        and (private.ar_normalize(s.name_ar) like '%' || v_norm || '%' or lower(s.name_fr) like '%' || lower(btrim(p_q)) || '%')), '[]'),
    'lessons', coalesce((select jsonb_agg(x) from (
      select l.id, l.title, l.type, l.subject_id, sub.name_ar as subject_name, tp.display_name as teacher_name,
             ts_headline('simple', l.description, v_tsq, 'MaxWords=18,MinWords=6') as snippet
      from public.lessons l
      join public.subjects sub on sub.id = l.subject_id
      join public.teacher_spaces sp on sp.id = l.space_id
      join public.teacher_profiles tp on tp.user_id = sp.teacher_id
      where (private.lesson_visible(l.id) or private.can_manage_lesson(l.id))
        and (p_subject is null or l.subject_id = p_subject)
        and (p_types is null or l.type::text = any (p_types))
        and (l.search @@ v_tsq or private.ar_normalize(l.title) like '%' || v_norm || '%')
      order by ts_rank(l.search, v_tsq) desc, l.created_at desc limit 30) x), '[]'),
    'bank', coalesce((select jsonb_agg(x) from (
      select b.id, b.title, b.exam_type, b.year, b.stream, b.subject_id
      from public.exam_bank b
      where b.deleted_at is null and (p_subject is null or b.subject_id = p_subject)
        and (b.search @@ v_tsq or private.ar_normalize(b.title) like '%' || v_norm || '%')
      order by b.year desc limit 20) x), '[]'));
end $$;

create or replace function public.search_suggest(p_q text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(distinct t), '[]'::jsonb) from (
    select l.title as t from public.lessons l
    where private.lesson_visible(l.id) and char_length(btrim(coalesce(p_q, ''))) >= 2
      and private.ar_normalize(l.title) like private.ar_normalize(btrim(p_q)) || '%'
    limit 8) x;
$$;

-- Next unfinished lessons in followed subjects, then the most watched ones the user has not opened.
create or replace function public.recommendations(p_limit int default 10) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  return coalesce((select jsonb_agg(x) from (
    (select l.id, l.title, l.type, l.subject_id, sub.name_ar as subject_name, 'continue' as reason, lp.percent
     from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id join public.subjects sub on sub.id = l.subject_id
     where lp.user_id = v_uid and lp.completed_at is null and private.lesson_visible(l.id)
     order by lp.updated_at desc limit 5)
    union all
    (select l.id, l.title, l.type, l.subject_id, sub.name_ar, 'popular', null
     from public.lessons l join public.subjects sub on sub.id = l.subject_id
     left join lateral (select coalesce(sum(v.watched_seconds), 0) as w from public.lesson_view_days v
                        where v.lesson_id = l.id and v.day > (now() - interval '30 days')::date) pop on true
     where private.lesson_visible(l.id)
       and not exists (select 1 from public.lesson_progress lp where lp.user_id = v_uid and lp.lesson_id = l.id)
       and (not exists (select 1 from public.subject_follows f where f.user_id = v_uid)
            or exists (select 1 from public.subject_follows f where f.user_id = v_uid and f.subject_id = l.subject_id))
     order by pop.w desc, l.created_at desc limit greatest(p_limit - 5, 3))
  ) x), '[]');
end $$;

create or replace function public.bank_list(p_type text default null, p_subject uuid default null, p_year int default null, p_stream text default null, p_lesson uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_signed_in();
  return jsonb_build_object(
    'subscribed', private.has_active_subscription(auth.uid()) or private.is_staff(),
    'exam_dates', private.setting('exam_dates'),
    'items', coalesce((select jsonb_agg(x order by x.year desc, x.title) from (
      select b.id, b.exam_type, b.year, b.session, b.subject_id, sub.name_ar as subject_name, b.stream, b.title, b.downloadable,
             b.statement_path is not null as has_statement, b.solution_path is not null as has_solution,
             b.solution_video_path is not null as has_video, b.tags
      from public.exam_bank b join public.subjects sub on sub.id = b.subject_id
      where b.deleted_at is null
        and (p_type is null or b.exam_type = p_type) and (p_subject is null or b.subject_id = p_subject)
        and (p_year is null or b.year = p_year) and (p_stream is null or b.stream = p_stream)
        and (p_lesson is null or exists (select 1 from public.exam_bank_lessons bl where bl.exam_id = b.id and bl.lesson_id = p_lesson))
      limit 500) x), '[]'),
    'years', coalesce((select jsonb_agg(distinct year order by year desc) from public.exam_bank where deleted_at is null), '[]'),
    'streams', coalesce((select jsonb_agg(distinct stream) from public.exam_bank where deleted_at is null and stream <> ''), '[]'));
end $$;

-- ───────────────────────── offline licenses ─────────────────────────
create or replace function public.issue_offline_license(p_lesson uuid, p_device_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); l public.lessons; v_lic public.offline_licenses; v_days int := private.setting_int('offline_license_days', 14);
begin
  select * into l from public.lessons where id = p_lesson;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not private.can_access_lesson_content(p_lesson) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  if not l.downloadable and not private.can_manage_lesson(p_lesson) then raise exception 'NOT_DOWNLOADABLE' using errcode = '42501'; end if;
  if not exists (select 1 from public.devices d where d.user_id = v_uid and d.device_id = p_device_id and d.revoked_at is null) then
    raise exception 'DEVICE_NOT_REGISTERED' using errcode = '42501';
  end if;
  insert into public.offline_licenses (user_id, device_id, lesson_id, expires_at)
  values (v_uid, p_device_id, p_lesson,
          least(now() + make_interval(days => v_days),
                coalesce((select max(s.ends_at) from public.subscriptions s where s.user_id = v_uid and s.cancelled_at is null), now() + make_interval(days => v_days))))
  on conflict (user_id, device_id, lesson_id) do update set issued_at = now(), expires_at = excluded.expires_at, revoked_at = null
  returning * into v_lic;
  return to_jsonb(v_lic);
end $$;

-- Re-validate every license held by this device (called when back online).
create or replace function public.refresh_offline_licenses(p_device_id text, p_lessons uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_out jsonb := '{}';
begin
  foreach v_id in array coalesce(p_lessons, '{}') loop
    if private.can_access_lesson_content(v_id) then
      v_out := v_out || jsonb_build_object(v_id::text, (public.issue_offline_license(v_id, p_device_id)) -> 'expires_at');
    else
      update public.offline_licenses set revoked_at = now() where user_id = v_uid and device_id = p_device_id and lesson_id = v_id;
      v_out := v_out || jsonb_build_object(v_id::text, null);
    end if;
  end loop;
  return jsonb_build_object('licenses', v_out, 'server_now', now());
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
