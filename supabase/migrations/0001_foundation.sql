-- 0001_foundation.sql
-- Schemas, enums, identity (profiles, devices), settings, audit, notifications and the
-- private helper functions every later migration relies on.
-- Rules: SECURITY DEFINER functions always `set search_path = ''` and use qualified names.

create schema if not exists extensions;
create schema if not exists private;

do $$ begin
  create extension if not exists pg_trgm with schema extensions;
exception when others then raise notice 'pg_trgm not available: %', sqlerrm;
end $$;

-- ───────────────────────── enums ─────────────────────────
create type public.user_role as enum ('admin', 'teacher', 'student');
create type public.lesson_type as enum ('video', 'pdf', 'images', 'files', 'qcm', 'paper_exam');
create type public.submission_status as enum ('submitted', 'in_review', 'graded', 'returned');
create type public.payment_status as enum ('pending', 'approved', 'rejected');
create type public.live_status as enum ('scheduled', 'live', 'ended', 'cancelled');
create type public.request_status as enum ('pending', 'approved', 'rejected');
create type public.platform_kind as enum ('android', 'android_tv', 'windows', 'web', 'ios_pwa');
create type public.game_type as enum ('mental_math', 'logic', 'memory', 'pattern', 'culture');
create type public.match_status as enum ('waiting', 'active', 'finished', 'abandoned');
create type public.notif_type as enum ('live', 'test', 'grade', 'payment', 'message', 'renewal', 'general', 'system');

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'student',
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text unique check (phone is null or phone ~ '^\+?[0-9]{8,15}$'),
  phone_verified_at timestamptz,
  avatar_path text,
  locale text not null default 'ar' check (locale in ('ar', 'fr')),
  level text check (level is null or char_length(level) <= 20),
  stream text check (stream is null or char_length(stream) <= 60),
  wilaya text check (wilaya is null or char_length(wilaya) <= 60),
  onboarded boolean not null default false,
  is_banned boolean not null default false,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- ───────────────────────── settings ─────────────────────────
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

insert into public.app_settings (key, value, is_public) values
  ('subscription_price_dzd', 'null', true),
  ('subscription_days', '365', true),
  ('payment_info', '{"rip": "", "holder": "", "bank": "CCP / BaridiMob", "instructions": ""}', true),
  ('max_devices', '3', true),
  ('admin_mfa_required', 'true', false),
  ('require_phone_for_payment', 'false', true),
  ('chat_filter', '{"block_links": true, "block_phones": true}', true),
  ('offline_license_days', '14', true),
  ('exam_dates', '{"BAC": null, "BEM": null}', true),
  ('notify_on_publish', 'true', false),
  ('support_contact', '""', true);

-- ───────────────────────── devices ─────────────────────────
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null check (char_length(device_id) between 8 and 128),
  platform public.platform_kind not null,
  name text not null default '' check (char_length(name) <= 80),
  session_id uuid,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, device_id)
);
create index devices_active_idx on public.devices (user_id) where revoked_at is null;
create index devices_session_idx on public.devices (session_id);

-- ───────────────────────── audit + client errors ─────────────────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

create table public.client_errors (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null default auth.uid(),
  message text not null check (char_length(message) <= 1000),
  route text check (char_length(route) <= 300),
  platform text check (char_length(platform) <= 20),
  app_version text check (char_length(app_version) <= 20),
  created_at timestamptz not null default now()
);

-- ───────────────────────── notifications ─────────────────────────
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notif_type not null,
  title text not null check (char_length(title) <= 140),
  body text not null default '' check (char_length(body) <= 1000),
  data jsonb not null default '{}',
  read_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.notification_prefs (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  live boolean not null default true,
  tests boolean not null default true,
  payments boolean not null default true,
  messages boolean not null default true,
  renewals boolean not null default true,
  general boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.push_tokens (
  token text primary key check (char_length(token) <= 4096),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform public.platform_kind not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- ───────────────────────── private helpers ─────────────────────────
create or replace function private.setting(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.value from public.app_settings s where s.key = p_key;
$$;

create or replace function private.setting_int(p_key text, p_default int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(
    case when jsonb_typeof(private.setting(p_key)) = 'number' then (private.setting(p_key))::text::int end,
    p_default);
$$;

create or replace function private.setting_bool(p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    case when jsonb_typeof(private.setting(p_key)) = 'boolean' then (private.setting(p_key))::text::boolean end,
    p_default);
$$;

create or replace function private.role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid() and not p.is_banned;
$$;

create or replace function private.is_banned() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_banned from public.profiles p where p.id = auth.uid()), true);
$$;

-- Admin requires MFA (aal2) unless admin_mfa_required = false (dev only).
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.role() = 'admin'
     and (not private.setting_bool('admin_mfa_required', true)
          or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
$$;

create or replace function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role() = 'teacher', false);
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_admin() or private.is_teacher(), false);
$$;

create or replace function private.is_signed_in() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not private.is_banned();
$$;

create or replace function private.has_active_subscription(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select false;  -- replaced in 0004_payments once the subscriptions table exists
$$;

-- The current JWT session must belong to a registered, non-revoked device.
create or replace function private.current_device_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select exists (
      select 1 from public.devices d
      where d.user_id = auth.uid()
        and d.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
        and d.revoked_at is null)
  ), false);
$$;

create or replace function private.audit(p_action text, p_entity text, p_entity_id text, p_data jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_data, '{}'));
$$;

create or replace function private.require_signed_in() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if private.is_banned() then raise exception 'ACCOUNT_BANNED' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_signed_in();
  if private.role() = 'admin' and not private.is_admin() then
    raise exception 'MFA_REQUIRED' using errcode = '42501';
  end if;
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create or replace function private.require_staff() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_signed_in();
  if not private.is_staff() then
    if private.role() = 'admin' then raise exception 'MFA_REQUIRED' using errcode = '42501'; end if;
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- Insert an in-app notification respecting the user's preferences (system ignores prefs).
create or replace function private.notify(p_user uuid, p_type public.notif_type, p_title text, p_body text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ok boolean;
begin
  select case p_type
           when 'live' then coalesce(np.live, true)
           when 'test' then coalesce(np.tests, true)
           when 'grade' then coalesce(np.tests, true)
           when 'payment' then coalesce(np.payments, true)
           when 'message' then coalesce(np.messages, true)
           when 'renewal' then coalesce(np.renewals, true)
           when 'general' then coalesce(np.general, true)
           else true end
    into v_ok
  from (select 1) one
  left join public.notification_prefs np on np.user_id = p_user;
  if coalesce(v_ok, true) then
    insert into public.notifications (user_id, type, title, body, data)
    values (p_user, p_type, left(p_title, 140), left(coalesce(p_body, ''), 1000), coalesce(p_data, '{}'));
  end if;
end $$;

create or replace function private.notify_admins(p_type public.notif_type, p_title text, p_body text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.profiles where role = 'admin' and not is_banned loop
    perform private.notify(r.id, p_type, p_title, p_body, p_data);
  end loop;
end $$;

-- ───────────────────────── triggers ─────────────────────────
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Users may edit their own profile but never their role, ban flag or phone verification.
create or replace function private.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and not private.is_admin() then
    if new.role is distinct from old.role
       or new.is_banned is distinct from old.is_banned
       or new.phone_verified_at is distinct from old.phone_verified_at
       or new.phone is distinct from old.phone then
      raise exception 'PROFILE_FIELD_LOCKED' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.profiles_guard();

-- New auth user ⇒ profile + notification preferences.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, locale)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    case when new.raw_user_meta_data ->> 'locale' = 'fr' then 'fr' else 'ar' end
  )
  on conflict (id) do nothing;
  insert into public.notification_prefs (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Phone confirmed by Supabase Auth (OTP) ⇒ mirror into profile.
create or replace function private.handle_user_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.phone_confirmed_at is not null
     and (old.phone_confirmed_at is null or new.phone is distinct from old.phone) then
    update public.profiles
       set phone = '+' || ltrim(new.phone, '+'), phone_verified_at = new.phone_confirmed_at
     where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_phone after update of phone_confirmed_at, phone on auth.users
  for each row execute function private.handle_user_phone();

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.devices enable row level security;
alter table public.audit_log enable row level security;
alter table public.client_errors enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.push_tokens enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.is_admin());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid() and not is_banned) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy settings_select on public.app_settings for select to anon, authenticated
  using (is_public or private.is_admin());
create policy settings_update on public.app_settings for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy devices_select on public.devices for select to authenticated
  using (user_id = auth.uid() or private.is_admin());

create policy audit_select on public.audit_log for select to authenticated using (private.is_admin());

create policy client_errors_insert on public.client_errors for insert to authenticated
  with check (user_id = auth.uid());
create policy client_errors_select on public.client_errors for select to authenticated
  using (private.is_admin());

create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

create policy prefs_select on public.notification_prefs for select to authenticated
  using (user_id = auth.uid());
create policy prefs_update on public.notification_prefs for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy push_tokens_all on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────────────────── API: time, devices, profile ─────────────────────────
create or replace function public.server_time() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('now', now());
$$;

create or replace function public.register_device(p_device_id text, p_platform public.platform_kind, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  v_session uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  v_max int := private.setting_int('max_devices', 3);
  v_row public.devices;
  v_active int;
begin
  if p_device_id is null or char_length(p_device_id) < 8 then
    raise exception 'INVALID_DEVICE' using errcode = '22023';
  end if;

  select * into v_row from public.devices where user_id = v_uid and device_id = p_device_id;

  if found and v_row.revoked_at is not null and v_row.session_id is not distinct from v_session then
    -- Same session that was signed out remotely: it must sign in again.
    return jsonb_build_object('ok', false, 'code', 'DEVICE_REVOKED');
  end if;

  if not found or v_row.revoked_at is not null then
    select count(*) into v_active from public.devices
     where user_id = v_uid and revoked_at is null and device_id <> p_device_id;
    if v_active >= v_max then
      return jsonb_build_object(
        'ok', false, 'code', 'DEVICE_LIMIT', 'max', v_max,
        'devices', coalesce((select jsonb_agg(jsonb_build_object(
            'id', d.id, 'name', d.name, 'platform', d.platform, 'last_seen_at', d.last_seen_at)
            order by d.last_seen_at desc)
          from public.devices d where d.user_id = v_uid and d.revoked_at is null), '[]'::jsonb));
    end if;
  end if;

  insert into public.devices (user_id, device_id, platform, name, session_id, last_seen_at, revoked_at)
  values (v_uid, p_device_id, p_platform, left(coalesce(p_name, ''), 80), v_session, now(), null)
  on conflict (user_id, device_id) do update
    set platform = excluded.platform, name = excluded.name, session_id = excluded.session_id,
        last_seen_at = now(), revoked_at = null
  returning * into v_row;

  return jsonb_build_object('ok', true, 'device', to_jsonb(v_row));
end $$;

create or replace function public.revoke_device(p_device uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  v_row public.devices;
begin
  select * into v_row from public.devices where id = p_device;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if v_row.user_id <> v_uid and not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.devices set revoked_at = now() where id = p_device;
  if v_row.session_id is not null then
    begin
      delete from auth.sessions where id = v_row.session_id;
    exception when others then
      raise notice 'could not delete auth session: %', sqlerrm;
    end;
  end if;
  if v_row.user_id <> v_uid then
    perform private.audit('device.revoke', 'devices', p_device::text, jsonb_build_object('user_id', v_row.user_id));
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.my_devices() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id, 'device_id', d.device_id, 'name', d.name, 'platform', d.platform,
      'created_at', d.created_at, 'last_seen_at', d.last_seen_at,
      'current', d.session_id is not distinct from nullif(auth.jwt() ->> 'session_id', '')::uuid)
      order by d.last_seen_at desc), '[]'::jsonb)
  from public.devices d
  where d.user_id = auth.uid() and d.revoked_at is null;
$$;

create or replace function public.touch_device() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ok boolean;
begin
  perform private.require_signed_in();
  update public.devices set last_seen_at = now()
   where user_id = auth.uid() and revoked_at is null
     and session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid;
  v_ok := found;
  return jsonb_build_object('ok', v_ok);
end $$;

create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p.id is null then null else jsonb_build_object(
    'id', p.id, 'role', p.role, 'full_name', p.full_name, 'phone', p.phone,
    'phone_verified', p.phone_verified_at is not null, 'avatar_path', p.avatar_path,
    'locale', p.locale, 'level', p.level, 'stream', p.stream, 'wilaya', p.wilaya,
    'onboarded', p.onboarded, 'is_banned', p.is_banned,
    'is_admin_effective', private.is_admin(),
    'subscribed', private.has_active_subscription(p.id),
    'device_ok', private.current_device_ok(),
    'server_now', now()) end
  from (select auth.uid() as uid) u
  left join public.profiles p on p.id = u.uid;
$$;

create or replace function public.update_my_profile(p_full_name text, p_locale text, p_level text, p_stream text, p_wilaya text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  update public.profiles set
    full_name = coalesce(left(trim(p_full_name), 120), full_name),
    locale = case when p_locale in ('ar', 'fr') then p_locale else locale end,
    level = coalesce(nullif(trim(p_level), ''), level),
    stream = nullif(trim(coalesce(p_stream, stream)), ''),
    wilaya = nullif(trim(coalesce(p_wilaya, wilaya)), ''),
    onboarded = true
  where id = v_uid;
  return public.me();
end $$;

create or replace function public.request_account_deletion() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  update public.profiles set deletion_requested_at = now() where id = v_uid;
  perform private.notify_admins('system', 'طلب حذف حساب', 'طلب مستخدم حذف حسابه وبياناته.', jsonb_build_object('user_id', v_uid));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.notifications_mark_read(p_ids bigint[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_n int;
begin
  update public.notifications set read_at = now()
   where user_id = v_uid and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'updated', v_n);
end $$;

create or replace function public.register_push_token(p_token text, p_platform public.platform_kind) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  insert into public.push_tokens (token, user_id, platform) values (p_token, v_uid, p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_update_setting(p_key text, p_value jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.app_settings set value = p_value, updated_at = now(), updated_by = auth.uid() where key = p_key;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform private.audit('setting.update', 'app_settings', p_key, jsonb_build_object('value', p_value));
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── grants ─────────────────────────
grant usage on schema public, private to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
