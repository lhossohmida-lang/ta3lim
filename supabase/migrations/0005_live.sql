-- 0005_live.sql — scheduled lives, provider stream data, live chat (pin/delete/mute/slow mode), presence, replays.

create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.teacher_spaces (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  teacher_name text not null default '',
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  scheduled_at timestamptz not null,
  started_at timestamptz,
  ended_at timestamptz,
  status public.live_status not null default 'scheduled',
  chat_enabled boolean not null default true,
  slow_mode_seconds int not null default 0 check (slow_mode_seconds between 0 and 600),
  replay_lesson_id uuid references public.lessons (id) on delete set null,
  peak_viewers int not null default 0,
  notified_soon boolean not null default false,
  created_at timestamptz not null default now()
);
create index live_sessions_sched_idx on public.live_sessions (status, scheduled_at);

-- Provider data. ingest/stream key: owner teacher + admin only. Playback served by live_join().
create table public.live_streams (
  live_id uuid primary key references public.live_sessions (id) on delete cascade,
  provider text not null default 'mock',
  provider_ref text,
  playback_url text,
  ingest_url text,
  stream_key text,
  recording_url text,
  updated_at timestamptz not null default now()
);

create table public.live_messages (
  id bigint generated always as identity primary key,
  live_id uuid not null references public.live_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  author_name text not null default '',
  author_role public.user_role not null default 'student',
  body text not null check (char_length(body) between 1 and 500),
  was_filtered boolean not null default false,
  is_pinned boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index live_messages_live_idx on public.live_messages (live_id, id);

create table public.live_mutes (
  live_id uuid not null references public.live_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  muted_until timestamptz not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  primary key (live_id, user_id)
);

create table public.live_presence (
  live_id uuid not null references public.live_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  watched_seconds int not null default 0,
  primary key (live_id, user_id)
);

-- Text filter shared by live chat and conversations (policy from app_settings.chat_filter).
create or replace function private.filter_text(p_text text, out result text, out filtered boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_policy jsonb := coalesce(private.setting('chat_filter'), '{}'); v_new text := coalesce(p_text, '');
begin
  if coalesce((v_policy ->> 'block_links')::boolean, true) then
    v_new := regexp_replace(v_new, '((https?://|www\.)[^\s]+|[a-z0-9-]+\.(com|net|org|dz|io|me|app|link|ly|gg|tk|xyz)(/[^\s]*)?)', '[رابط محجوب]', 'gi');
  end if;
  if coalesce((v_policy ->> 'block_phones')::boolean, true) then
    -- Algerian mobiles/landlines (05/06/07…, 0[2-4]…, +213 / 00213) and any other +international number.
    v_new := regexp_replace(v_new, '(((\+|00)213[ .\-]?|0)[2-7]([ .\-]?[0-9]){7,8}|\+[0-9]([ .\-]?[0-9]){7,13})', '[رقم محجوب]', 'g');
  end if;
  result := v_new;
  filtered := v_new is distinct from coalesce(p_text, '');
end $$;

create or replace function private.can_moderate_live(p_live uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_admin() or exists (
    select 1 from public.live_sessions l where l.id = p_live and l.teacher_id = auth.uid() and private.is_teacher()), false);
$$;

create or replace function private.can_watch_live(p_live uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_moderate_live(p_live)
    or (private.is_signed_in() and private.has_active_subscription(auth.uid()) and private.current_device_ok()
        and exists (select 1 from public.live_sessions l where l.id = p_live and private.space_visible(l.space_id))), false);
$$;

-- Enforce mute / slow mode / chat enabled / filtering on every live chat message.
create or replace function private.live_messages_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare l public.live_sessions; v_last timestamptz; f record;
begin
  select * into l from public.live_sessions where id = new.live_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  new.user_id := auth.uid();
  if not private.can_watch_live(new.live_id) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  if not private.can_moderate_live(new.live_id) then
    if l.status <> 'live' or not l.chat_enabled then raise exception 'CHAT_CLOSED' using errcode = '42501'; end if;
    if exists (select 1 from public.live_mutes m where m.live_id = new.live_id and m.user_id = new.user_id and m.muted_until > now()) then
      raise exception 'MUTED' using errcode = '42501';
    end if;
    if l.slow_mode_seconds > 0 then
      select max(created_at) into v_last from public.live_messages
       where live_id = new.live_id and user_id = new.user_id and deleted_at is null;
      if v_last is not null and now() - v_last < make_interval(secs => l.slow_mode_seconds) then
        raise exception 'SLOW_MODE' using errcode = '42501';
      end if;
    end if;
    new.is_pinned := false;
  end if;
  select * into f from private.filter_text(new.body);
  new.body := f.result;
  new.was_filtered := f.filtered;
  new.author_name := private.user_display_name(new.user_id);
  new.author_role := coalesce(private.role(), 'student');
  new.deleted_at := null;
  new.created_at := now();
  return new;
end $$;

create trigger live_messages_before before insert on public.live_messages
  for each row execute function private.live_messages_before();

alter table public.live_sessions enable row level security;
alter table public.live_streams enable row level security;
alter table public.live_messages enable row level security;
alter table public.live_mutes enable row level security;
alter table public.live_presence enable row level security;

create policy live_select on public.live_sessions for select to authenticated
  using (private.space_visible(space_id) or private.can_manage_space(space_id));
create policy live_update on public.live_sessions for update to authenticated
  using (private.can_manage_space(space_id)) with check (private.can_manage_space(space_id));
create policy live_streams_select on public.live_streams for select to authenticated
  using (private.can_moderate_live(live_id));
create policy live_messages_select on public.live_messages for select to authenticated
  using (private.can_watch_live(live_id) and (deleted_at is null or private.can_moderate_live(live_id)));
create policy live_messages_insert on public.live_messages for insert to authenticated
  with check (user_id = auth.uid());
create policy live_mutes_select on public.live_mutes for select to authenticated
  using (user_id = auth.uid() or private.can_moderate_live(live_id));
create policy live_presence_select on public.live_presence for select to authenticated
  using (user_id = auth.uid() or private.can_moderate_live(live_id));

-- ───────────────────────── API ─────────────────────────
create or replace function public.live_schedule(p_space uuid, p_title text, p_description text, p_scheduled_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.teacher_spaces; v_live public.live_sessions; r record;
begin
  perform private.require_staff();
  select * into s from public.teacher_spaces where id = p_space;
  if not found or not private.can_manage_space(p_space) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_scheduled_at < now() - interval '5 minutes' then raise exception 'INVALID_DATE' using errcode = '22023'; end if;
  insert into public.live_sessions (space_id, subject_id, teacher_id, teacher_name, title, description, scheduled_at)
  values (p_space, s.subject_id, s.teacher_id,
          coalesce((select display_name from public.teacher_profiles where user_id = s.teacher_id), ''),
          p_title, coalesce(p_description, ''), p_scheduled_at)
  returning * into v_live;
  insert into public.live_streams (live_id) values (v_live.id);
  for r in select f.user_id from public.subject_follows f where f.subject_id = s.subject_id loop
    perform private.notify(r.user_id, 'live', 'لايف مجدول: ' || p_title,
      v_live.teacher_name || ' — ' || to_char(p_scheduled_at at time zone 'Africa/Algiers', 'YYYY-MM-DD HH24:MI'),
      jsonb_build_object('live_id', v_live.id, 'route', '/live/' || v_live.id));
  end loop;
  return to_jsonb(v_live);
end $$;

-- Called by the live-provider Edge Function (service role) or the local driver emulation.
create or replace function public.live_attach_stream(p_live uuid, p_provider text, p_ref text, p_playback text, p_ingest text, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and current_setting('app.internal', true) is distinct from 'on' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  insert into public.live_streams (live_id, provider, provider_ref, playback_url, ingest_url, stream_key, updated_at)
  values (p_live, p_provider, p_ref, p_playback, p_ingest, p_key, now())
  on conflict (live_id) do update set provider = excluded.provider, provider_ref = excluded.provider_ref,
    playback_url = excluded.playback_url, ingest_url = excluded.ingest_url, stream_key = excluded.stream_key, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.live_set_status(p_live uuid, p_status public.live_status) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.live_sessions; r record; v_service boolean;
begin
  v_service := coalesce(auth.jwt() ->> 'role', '') = 'service_role' or current_setting('app.internal', true) = 'on';
  select * into l from public.live_sessions where id = p_live for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not v_service and not private.can_moderate_live(p_live) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if l.status in ('ended', 'cancelled') then raise exception 'LIVE_FINISHED' using errcode = '55000'; end if;
  update public.live_sessions set status = p_status,
    started_at = case when p_status = 'live' then coalesce(started_at, now()) else started_at end,
    ended_at = case when p_status in ('ended', 'cancelled') then now() else ended_at end
  where id = p_live;
  if p_status = 'live' and l.status <> 'live' then
    for r in select f.user_id from public.subject_follows f where f.subject_id = l.subject_id loop
      perform private.notify(r.user_id, 'live', 'مباشر الآن: ' || l.title, l.teacher_name,
        jsonb_build_object('live_id', l.id, 'route', '/live/' || l.id));
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

create or replace function public.live_join(p_live uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.live_sessions; st public.live_streams; v_count int;
begin
  perform private.require_signed_in();
  select * into l from public.live_sessions where id = p_live;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not private.can_watch_live(p_live) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  select * into st from public.live_streams where live_id = p_live;
  if l.status = 'live' then
    insert into public.live_presence (live_id, user_id) values (p_live, auth.uid())
    on conflict (live_id, user_id) do update set last_seen_at = now();
    select count(*) into v_count from public.live_presence where live_id = p_live and last_seen_at > now() - interval '90 seconds';
    update public.live_sessions set peak_viewers = greatest(peak_viewers, v_count) where id = p_live;
  end if;
  return jsonb_build_object(
    'live', to_jsonb(l),
    'playback_url', case when l.status = 'live' then st.playback_url end,
    'replay_lesson_id', l.replay_lesson_id,
    'can_moderate', private.can_moderate_live(p_live),
    'ingest', case when private.can_moderate_live(p_live)
                   then jsonb_build_object('url', st.ingest_url, 'key', st.stream_key, 'provider', st.provider) end,
    'muted_until', (select muted_until from public.live_mutes where live_id = p_live and user_id = auth.uid() and muted_until > now()),
    'server_now', now());
end $$;

create or replace function public.live_heartbeat(p_live uuid, p_seconds int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_viewers int;
begin
  perform private.require_signed_in();
  update public.live_presence set last_seen_at = now(), watched_seconds = watched_seconds + least(greatest(p_seconds, 0), 120)
   where live_id = p_live and user_id = auth.uid();
  select count(*) into v_viewers from public.live_presence where live_id = p_live and last_seen_at > now() - interval '90 seconds';
  update public.live_sessions set peak_viewers = greatest(peak_viewers, v_viewers) where id = p_live;
  return jsonb_build_object('ok', true, 'viewers', v_viewers);
end $$;

create or replace function public.live_moderate(p_live uuid, p_action text, p_message bigint default null, p_user uuid default null, p_value int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_moderate_live(p_live) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  case p_action
    when 'pin' then
      update public.live_messages set is_pinned = false where live_id = p_live and is_pinned;
      update public.live_messages set is_pinned = true where id = p_message and live_id = p_live;
    when 'unpin' then update public.live_messages set is_pinned = false where id = p_message and live_id = p_live;
    when 'delete' then update public.live_messages set deleted_at = now(), deleted_by = auth.uid(), is_pinned = false
                       where id = p_message and live_id = p_live;
    when 'mute' then
      insert into public.live_mutes (live_id, user_id, muted_until)
      values (p_live, p_user, now() + make_interval(mins => coalesce(p_value, 10)))
      on conflict (live_id, user_id) do update set muted_until = excluded.muted_until;
    when 'unmute' then delete from public.live_mutes where live_id = p_live and user_id = p_user;
    when 'slow_mode' then update public.live_sessions set slow_mode_seconds = least(greatest(coalesce(p_value, 0), 0), 600) where id = p_live;
    when 'chat' then update public.live_sessions set chat_enabled = coalesce(p_value, 1) = 1 where id = p_live;
    else raise exception 'INVALID_ACTION' using errcode = '22023';
  end case;
  return jsonb_build_object('ok', true);
end $$;

-- Turn the recording into a replay lesson inside the space's "الإعادات" chapter.
create or replace function public.live_to_replay(p_live uuid, p_asset_path text, p_duration int, p_size bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.live_sessions; v_chapter uuid; v_lesson uuid; v_service boolean;
begin
  v_service := coalesce(auth.jwt() ->> 'role', '') = 'service_role' or current_setting('app.internal', true) = 'on';
  select * into l from public.live_sessions where id = p_live;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not v_service and not private.can_moderate_live(p_live) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if l.replay_lesson_id is not null then return jsonb_build_object('ok', true, 'lesson_id', l.replay_lesson_id); end if;
  select id into v_chapter from public.chapters where space_id = l.space_id and is_replays and deleted_at is null limit 1;
  if v_chapter is null then
    insert into public.chapters (space_id, title, order_index, is_replays)
    values (l.space_id, 'الإعادات', 10000, true) returning id into v_chapter;
  end if;
  insert into public.lessons (chapter_id, space_id, subject_id, type, title, description, is_published, duration_seconds, source_live_id, created_by)
  values (v_chapter, l.space_id, l.subject_id, 'video', 'إعادة: ' || l.title, l.description, true, coalesce(p_duration, 0), l.id, l.teacher_id)
  returning id into v_lesson;
  insert into public.lesson_assets (lesson_id, kind, path, file_name, mime, size_bytes, duration_seconds)
  values (v_lesson, 'video', p_asset_path, 'replay.mp4', 'video/mp4', coalesce(p_size, 0), coalesce(p_duration, 0));
  update public.live_sessions set replay_lesson_id = v_lesson, status = 'ended', ended_at = coalesce(ended_at, now()) where id = p_live;
  return jsonb_build_object('ok', true, 'lesson_id', v_lesson);
end $$;

-- Circles at the top of home: live now + next 24h.
create or replace function public.live_circles() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'title', l.title, 'status', l.status, 'scheduled_at', l.scheduled_at, 'teacher_id', l.teacher_id,
    'teacher_name', l.teacher_name, 'teacher_photo', tp.photo_path, 'subject_id', l.subject_id, 'subject_name', s.name_ar)
    order by (l.status = 'live') desc, l.scheduled_at), '[]'::jsonb)
  from public.live_sessions l
  join public.subjects s on s.id = l.subject_id
  left join public.teacher_profiles tp on tp.user_id = l.teacher_id
  where private.is_signed_in() and private.space_visible(l.space_id)
    and (l.status = 'live' or (l.status = 'scheduled' and l.scheduled_at between now() - interval '2 hours' and now() + interval '24 hours'));
$$;

create or replace function public.live_list(p_scope text default 'upcoming') returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id, 'title', l.title, 'description', l.description, 'status', l.status, 'scheduled_at', l.scheduled_at,
    'started_at', l.started_at, 'ended_at', l.ended_at, 'teacher_id', l.teacher_id, 'teacher_name', l.teacher_name,
    'subject_name', s.name_ar, 'replay_lesson_id', l.replay_lesson_id, 'peak_viewers', l.peak_viewers, 'space_id', l.space_id)
    order by case when p_scope = 'past' then extract(epoch from l.scheduled_at) * -1 else extract(epoch from l.scheduled_at) end), '[]'::jsonb)
  from public.live_sessions l join public.subjects s on s.id = l.subject_id
  where private.is_signed_in()
    and (private.space_visible(l.space_id) or private.can_manage_space(l.space_id))
    and case p_scope
      when 'upcoming' then l.status in ('scheduled', 'live')
      when 'past' then l.status = 'ended'
      when 'mine' then l.teacher_id = auth.uid() or private.is_admin()
      else true end;
$$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
