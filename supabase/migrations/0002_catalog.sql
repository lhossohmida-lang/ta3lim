-- 0002_catalog.sql — subjects, teacher spaces, chapters, lessons, assets, progress.

-- Arabic-aware normalisation for search (strip tashkeel/tatweel, unify alef/ya/ta marbuta).
create or replace function private.ar_normalize(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(translate(
    regexp_replace(coalesce(p, ''), '[ً-ٰٟـ]', '', 'g'),
    'أإآٱىة', 'اااايه'));
$$;

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_fr text not null default '' check (char_length(name_fr) <= 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  icon text not null default 'book-open',
  color text not null default 'brand',
  levels text[] not null default '{}',
  order_index int not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.subject_follows (
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);
create index subject_follows_subject_idx on public.subject_follows (subject_id);

create table public.teacher_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 1000),
  photo_path text,
  cover_path text,
  created_at timestamptz not null default now()
);

create table public.teacher_spaces (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  description text not null default '' check (char_length(description) <= 1000),
  is_hidden boolean not null default false,
  order_index int not null default 0,
  created_at timestamptz not null default now(),
  unique (subject_id, teacher_id)
);
create index teacher_spaces_teacher_idx on public.teacher_spaces (teacher_id);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.teacher_spaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  order_index int not null default 0,
  is_published boolean not null default true,
  is_replays boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index chapters_space_idx on public.chapters (space_id, order_index);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  space_id uuid not null references public.teacher_spaces (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  type public.lesson_type not null,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  body_text text not null default '' check (char_length(body_text) <= 100000),
  order_index int,
  is_published boolean not null default false,
  downloadable boolean not null default true,
  duration_seconds int not null default 0 check (duration_seconds >= 0),
  due_at timestamptz,
  allow_late boolean not null default true,
  is_closed boolean not null default false,
  practice_offline boolean not null default false,
  max_score numeric(6,2) not null default 20 check (max_score > 0),
  source_live_id uuid,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  search tsvector generated always as (
    to_tsvector('simple'::regconfig, private.ar_normalize(title || ' ' || description || ' ' || body_text))
  ) stored
);
create index lessons_chapter_idx on public.lessons (chapter_id, order_index);
create index lessons_subject_due_idx on public.lessons (subject_id, due_at) where due_at is not null;
create index lessons_search_idx on public.lessons using gin (search);

do $$ begin
  execute 'create index lessons_title_trgm on public.lessons using gin (title extensions.gin_trgm_ops)';
exception when others then raise notice 'trgm index skipped: %', sqlerrm;
end $$;

create table public.lesson_assets (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  kind text not null check (kind in ('video', 'pdf', 'image', 'file', 'audio')),
  path text not null check (char_length(path) <= 500),
  file_name text not null default '' check (char_length(file_name) <= 200),
  mime text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  duration_seconds int not null default 0,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);
create index lesson_assets_lesson_idx on public.lesson_assets (lesson_id, order_index);

create table public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  position_seconds int not null default 0 check (position_seconds >= 0),
  percent numeric(5,2) not null default 0 check (percent between 0 and 100),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

create table public.lesson_view_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  day date not null,
  watched_seconds int not null default 0,
  primary key (user_id, lesson_id, day)
);
create index lesson_view_days_lesson_idx on public.lesson_view_days (lesson_id, day);

-- ───────────────────────── helpers ─────────────────────────
create or replace function private.owns_space(p_space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1 from public.teacher_spaces s where s.id = p_space and s.teacher_id = auth.uid());
$$;

create or replace function private.can_manage_space(p_space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_admin() or private.owns_space(p_space), false);
$$;

create or replace function private.can_manage_lesson(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_admin()
    or private.owns_space((select l.space_id from public.lessons l where l.id = p_lesson)), false);
$$;

create or replace function private.space_visible(p_space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.teacher_spaces s join public.subjects sub on sub.id = s.subject_id
    where s.id = p_space and not s.is_hidden and sub.is_published and sub.deleted_at is null);
$$;

-- Catalog visibility (titles) for any signed-in user.
create or replace function private.lesson_visible(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lessons l
      join public.chapters c on c.id = l.chapter_id
    where l.id = p_lesson and l.is_published and l.deleted_at is null
      and c.is_published and c.deleted_at is null and private.space_visible(l.space_id));
$$;

-- Paid content (assets, questions, playback): staff owner/admin, or subscribed student on a valid device.
create or replace function private.can_access_lesson_content(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.can_manage_lesson(p_lesson)
    or (private.is_signed_in()
        and private.lesson_visible(p_lesson)
        and private.has_active_subscription(auth.uid())
        and private.current_device_ok()),
    false);
$$;

-- ───────────────────────── triggers ─────────────────────────
create or replace function private.lessons_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_space uuid; v_subject uuid;
begin
  select c.space_id, s.subject_id into v_space, v_subject
  from public.chapters c join public.teacher_spaces s on s.id = c.space_id
  where c.id = new.chapter_id;
  if v_space is null then raise exception 'CHAPTER_NOT_FOUND' using errcode = 'P0002'; end if;
  new.space_id := v_space;
  new.subject_id := v_subject;
  if new.order_index is null then
    select coalesce(max(order_index), -1) + 1 into new.order_index
    from public.lessons where chapter_id = new.chapter_id;
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;

create trigger lessons_fill before insert or update of chapter_id, title, description, body_text, is_published, due_at, order_index
  on public.lessons for each row execute function private.lessons_fill();

-- Notify followers when a lesson becomes published.
create or replace function private.lessons_notify_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; v_subject text;
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) and new.deleted_at is null
     and private.setting_bool('notify_on_publish', true) then
    select name_ar into v_subject from public.subjects where id = new.subject_id;
    for r in select f.user_id from public.subject_follows f where f.subject_id = new.subject_id loop
      perform private.notify(r.user_id, (case when new.type in ('qcm', 'paper_exam') then 'test' else 'general' end)::public.notif_type,
        'درس جديد في ' || coalesce(v_subject, ''), new.title,
        jsonb_build_object('lesson_id', new.id, 'route', '/lessons/' || new.id));
    end loop;
  end if;
  return new;
end $$;

create trigger lessons_notify_publish after insert or update of is_published on public.lessons
  for each row execute function private.lessons_notify_publish();

-- ───────────────────────── RLS ─────────────────────────
alter table public.subjects enable row level security;
alter table public.subject_follows enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.teacher_spaces enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_assets enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.lesson_view_days enable row level security;

create policy subjects_select on public.subjects for select to authenticated
  using ((is_published and deleted_at is null) or private.is_staff());
create policy subjects_write on public.subjects for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy follows_select on public.subject_follows for select to authenticated using (user_id = auth.uid());
create policy follows_insert on public.subject_follows for insert to authenticated with check (user_id = auth.uid());
create policy follows_delete on public.subject_follows for delete to authenticated using (user_id = auth.uid());

create policy teacher_profiles_select on public.teacher_profiles for select to authenticated using (true);
create policy teacher_profiles_update on public.teacher_profiles for update to authenticated
  using (user_id = auth.uid() or private.is_admin()) with check (user_id = auth.uid() or private.is_admin());
create policy teacher_profiles_insert on public.teacher_profiles for insert to authenticated
  with check (private.is_admin());
create policy teacher_profiles_delete on public.teacher_profiles for delete to authenticated
  using (private.is_admin());

create policy spaces_select on public.teacher_spaces for select to authenticated
  using (private.space_visible(id) or teacher_id = auth.uid() or private.is_admin());
create policy spaces_insert on public.teacher_spaces for insert to authenticated with check (private.is_admin());
create policy spaces_update on public.teacher_spaces for update to authenticated
  using (private.can_manage_space(id)) with check (private.can_manage_space(id));
create policy spaces_delete on public.teacher_spaces for delete to authenticated using (private.is_admin());

create policy chapters_select on public.chapters for select to authenticated
  using ((is_published and deleted_at is null and private.space_visible(space_id)) or private.can_manage_space(space_id));
create policy chapters_write on public.chapters for all to authenticated
  using (private.can_manage_space(space_id)) with check (private.can_manage_space(space_id));

create policy lessons_select on public.lessons for select to authenticated
  using (private.lesson_visible(id) or private.can_manage_space(space_id));
create policy lessons_insert on public.lessons for insert to authenticated
  with check (private.can_manage_space(space_id));
create policy lessons_update on public.lessons for update to authenticated
  using (private.can_manage_space(space_id)) with check (private.can_manage_space(space_id));
create policy lessons_delete on public.lessons for delete to authenticated using (private.is_admin());

create policy assets_select on public.lesson_assets for select to authenticated
  using (private.can_access_lesson_content(lesson_id));
create policy assets_write on public.lesson_assets for all to authenticated
  using (private.can_manage_lesson(lesson_id)) with check (private.can_manage_lesson(lesson_id));

create policy progress_select on public.lesson_progress for select to authenticated
  using (user_id = auth.uid() or private.can_manage_lesson(lesson_id));
create policy view_days_select on public.lesson_view_days for select to authenticated
  using (user_id = auth.uid() or private.can_manage_lesson(lesson_id));

-- ───────────────────────── API ─────────────────────────
create or replace function public.follow_subjects(p_subject_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  delete from public.subject_follows where user_id = v_uid and not (subject_id = any (coalesce(p_subject_ids, '{}')));
  insert into public.subject_follows (user_id, subject_id)
  select v_uid, s.id from public.subjects s
  where s.id = any (coalesce(p_subject_ids, '{}')) and s.is_published and s.deleted_at is null
  on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.reorder_chapters(p_space uuid, p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_manage_space(p_space) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.chapters c set order_index = o.ord - 1
  from unnest(p_ids) with ordinality as o(id, ord)
  where c.id = o.id and c.space_id = p_space;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.reorder_lessons(p_chapter uuid, p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_space uuid;
begin
  perform private.require_staff();
  select space_id into v_space from public.chapters where id = p_chapter;
  if v_space is null or not private.can_manage_space(v_space) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.lessons l set order_index = o.ord - 1
  from unnest(p_ids) with ordinality as o(id, ord)
  where l.id = o.id and l.chapter_id = p_chapter;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.soft_delete_lesson(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_manage_lesson(p_lesson) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.lessons set deleted_at = now(), deleted_by = auth.uid() where id = p_lesson and deleted_at is null;
  perform private.audit('lesson.delete', 'lessons', p_lesson::text);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.restore_lesson(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_manage_lesson(p_lesson) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.lessons set deleted_at = null, deleted_by = null where id = p_lesson;
  perform private.audit('lesson.restore', 'lessons', p_lesson::text);
  return jsonb_build_object('ok', true);
end $$;

-- Permanent delete (admin). Returns the storage paths the caller must remove.
create or replace function public.purge_lesson(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_paths jsonb;
begin
  perform private.require_admin();
  select coalesce(jsonb_agg(path), '[]') into v_paths from public.lesson_assets where lesson_id = p_lesson;
  delete from public.lessons where id = p_lesson and deleted_at is not null;
  if not found then raise exception 'NOT_IN_TRASH' using errcode = '22023'; end if;
  perform private.audit('lesson.purge', 'lessons', p_lesson::text, jsonb_build_object('paths', v_paths));
  return jsonb_build_object('ok', true, 'paths', v_paths);
end $$;

create or replace function public.soft_delete_chapter(p_chapter uuid, p_restore boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_space uuid;
begin
  perform private.require_staff();
  select space_id into v_space from public.chapters where id = p_chapter;
  if v_space is null or not private.can_manage_space(v_space) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.chapters set deleted_at = case when p_restore then null else now() end where id = p_chapter;
  perform private.audit(case when p_restore then 'chapter.restore' else 'chapter.delete' end, 'chapters', p_chapter::text);
  return jsonb_build_object('ok', true);
end $$;

-- Progress: the highest position/percent wins (multi-device + offline sync safe).
create or replace function public.save_progress(p_lesson uuid, p_position int, p_percent numeric, p_watched_seconds int default 0, p_complete boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  v_pct numeric := least(greatest(coalesce(p_percent, 0), 0), 100);
  v_row public.lesson_progress;
begin
  if not private.can_access_lesson_content(p_lesson) then
    raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501';
  end if;
  insert into public.lesson_progress as lp (user_id, lesson_id, position_seconds, percent, completed_at, updated_at)
  values (v_uid, p_lesson, greatest(coalesce(p_position, 0), 0), v_pct,
          case when p_complete or v_pct >= 90 then now() end, now())
  on conflict (user_id, lesson_id) do update set
    position_seconds = excluded.position_seconds,
    percent = greatest(lp.percent, excluded.percent),
    completed_at = coalesce(lp.completed_at, excluded.completed_at),
    updated_at = now()
  returning * into v_row;

  if coalesce(p_watched_seconds, 0) > 0 then
    insert into public.lesson_view_days as v (user_id, lesson_id, day, watched_seconds)
    values (v_uid, p_lesson, (now() at time zone 'Africa/Algiers')::date, least(p_watched_seconds, 600))
    on conflict (user_id, lesson_id, day) do update set watched_seconds = v.watched_seconds + excluded.watched_seconds;
  end if;
  return to_jsonb(v_row);
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
