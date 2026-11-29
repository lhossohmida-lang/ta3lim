-- 0006_chat.sql — chat requests (admin approval), student↔teacher conversations, reports.

create table public.chat_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  message text not null default '' check (char_length(message) <= 500),
  status public.request_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 500),
  created_at timestamptz not null default now()
);
create unique index chat_requests_one_pending on public.chat_requests (student_id, teacher_id) where status = 'pending';

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  student_name text not null default '',
  teacher_name text not null default '',
  request_id uuid references public.chat_requests (id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  closed_at timestamptz,
  unique (student_id, teacher_id)
);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body text not null default '' check (char_length(body) <= 2000),
  image_path text check (image_path is null or char_length(image_path) <= 500),
  was_filtered boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (char_length(body) > 0 or image_path is not null)
);
create index messages_conv_idx on public.messages (conversation_id, id);

create table public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id bigint not null references public.messages (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);

create table public.conversation_reads (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create or replace function private.in_conversation(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations c where c.id = p_conv and (c.student_id = auth.uid() or c.teacher_id = auth.uid()));
$$;

-- Student side becomes read-only when the subscription ends; closed conversations are read-only for all.
create or replace function private.conversation_read_only(p_conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select c.closed_at is not null or not private.has_active_subscription(c.student_id)
                   from public.conversations c where c.id = p_conv), true);
$$;

create or replace function private.messages_before() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f record;
begin
  new.sender_id := auth.uid();
  if not private.in_conversation(new.conversation_id) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if private.conversation_read_only(new.conversation_id) then raise exception 'CONVERSATION_READ_ONLY' using errcode = '42501'; end if;
  if new.image_path is not null and split_part(new.image_path, '/', 1) <> new.conversation_id::text then
    raise exception 'INVALID_IMAGE_PATH' using errcode = '22023';
  end if;
  select * into f from private.filter_text(new.body);
  new.body := f.result;
  new.was_filtered := f.filtered;
  new.created_at := now();
  new.deleted_at := null;
  return new;
end $$;

create or replace function private.messages_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.conversations; v_to uuid; v_from text;
begin
  select * into c from public.conversations where id = new.conversation_id;
  update public.conversations set last_message_at = new.created_at where id = c.id;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (c.id, new.sender_id, now())
  on conflict (conversation_id, user_id) do update set last_read_at = now();
  if new.sender_id = c.student_id then v_to := c.teacher_id; v_from := c.student_name;
  else v_to := c.student_id; v_from := c.teacher_name; end if;
  perform private.notify(v_to, 'message', 'رسالة من ' || v_from,
    case when new.body <> '' then left(new.body, 140) else '📷 صورة' end,
    jsonb_build_object('conversation_id', c.id, 'route', '/chat/' || c.id));
  return new;
end $$;

create trigger messages_before before insert on public.messages for each row execute function private.messages_before();
create trigger messages_after after insert on public.messages for each row execute function private.messages_after();

alter table public.chat_requests enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_reports enable row level security;
alter table public.conversation_reads enable row level security;

create policy chat_requests_select on public.chat_requests for select to authenticated
  using (student_id = auth.uid() or private.is_admin());
create policy conversations_select on public.conversations for select to authenticated
  using (student_id = auth.uid() or teacher_id = auth.uid() or private.is_admin());
create policy messages_select on public.messages for select to authenticated
  using ((private.in_conversation(conversation_id) and deleted_at is null) or private.is_admin());
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = auth.uid());
create policy reports_select on public.message_reports for select to authenticated
  using (reporter_id = auth.uid() or private.is_admin());
create policy reads_select on public.conversation_reads for select to authenticated
  using (user_id = auth.uid());

-- ───────────────────────── API ─────────────────────────
create or replace function public.chat_request_create(p_teacher uuid, p_subject uuid, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_row public.chat_requests;
begin
  if not private.has_active_subscription(v_uid) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  if not exists (select 1 from public.teacher_profiles where user_id = p_teacher) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if exists (select 1 from public.conversations where student_id = v_uid and teacher_id = p_teacher and closed_at is null) then
    raise exception 'CONVERSATION_EXISTS' using errcode = '23505';
  end if;
  insert into public.chat_requests (student_id, teacher_id, subject_id, message)
  values (v_uid, p_teacher, p_subject, left(coalesce(p_message, ''), 500)) returning * into v_row;
  perform private.notify_admins('message', 'طلب دردشة جديد', private.user_display_name(v_uid), jsonb_build_object('route', '/admin/chats'));
  return to_jsonb(v_row);
exception when unique_violation then
  raise exception 'REQUEST_ALREADY_PENDING' using errcode = '23505';
end $$;

create or replace function public.chat_request_review(p_request uuid, p_approve boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.chat_requests; v_conv uuid;
begin
  perform private.require_admin();
  select * into r from public.chat_requests where id = p_request for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if r.status <> 'pending' then raise exception 'ALREADY_REVIEWED' using errcode = '55000'; end if;
  update public.chat_requests set status = case when p_approve then 'approved'::public.request_status else 'rejected'::public.request_status end,
    reviewed_by = auth.uid(), reviewed_at = now(), reject_reason = case when p_approve then null else left(p_reason, 500) end
  where id = p_request;
  if p_approve then
    insert into public.conversations (student_id, teacher_id, student_name, teacher_name, request_id)
    values (r.student_id, r.teacher_id, private.user_display_name(r.student_id),
            coalesce((select display_name from public.teacher_profiles where user_id = r.teacher_id), ''), r.id)
    on conflict (student_id, teacher_id) do update set closed_at = null, request_id = excluded.request_id
    returning id into v_conv;
    perform private.notify(r.student_id, 'message', 'تم قبول طلب الدردشة', '', jsonb_build_object('route', '/chat/' || v_conv));
    perform private.notify(r.teacher_id, 'message', 'محادثة جديدة مع تلميذ', private.user_display_name(r.student_id),
      jsonb_build_object('route', '/chat/' || v_conv));
  else
    perform private.notify(r.student_id, 'message', 'تم رفض طلب الدردشة', coalesce(p_reason, ''), jsonb_build_object('route', '/chat'));
  end if;
  perform private.audit(case when p_approve then 'chat_request.approve' else 'chat_request.reject' end, 'chat_requests', p_request::text);
  return jsonb_build_object('ok', true, 'conversation_id', v_conv);
end $$;

create or replace function public.my_conversations() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  return jsonb_build_object(
    'conversations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'student_id', c.student_id, 'teacher_id', c.teacher_id,
        'title', case when c.student_id = v_uid then c.teacher_name else c.student_name end,
        'photo', case when c.student_id = v_uid then (select photo_path from public.teacher_profiles where user_id = c.teacher_id) end,
        'last_message_at', c.last_message_at, 'read_only', private.conversation_read_only(c.id),
        'last_message', (select case when m.body <> '' then left(m.body, 80) else '📷' end from public.messages m
                         where m.conversation_id = c.id and m.deleted_at is null order by m.id desc limit 1),
        'unread', (select count(*) from public.messages m where m.conversation_id = c.id and m.sender_id <> v_uid and m.deleted_at is null
                   and m.created_at > coalesce((select last_read_at from public.conversation_reads cr where cr.conversation_id = c.id and cr.user_id = v_uid), '-infinity')))
        order by c.last_message_at desc nulls last)
      from public.conversations c where c.student_id = v_uid or c.teacher_id = v_uid), '[]'),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'teacher_id', r.teacher_id, 'status', r.status,
        'teacher_name', (select display_name from public.teacher_profiles where user_id = r.teacher_id),
        'reject_reason', r.reject_reason, 'created_at', r.created_at) order by r.created_at desc)
      from public.chat_requests r where r.student_id = v_uid), '[]'));
end $$;

create or replace function public.conversation_detail(p_conv uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.conversations;
begin
  perform private.require_signed_in();
  select * into c from public.conversations where id = p_conv;
  if not found or not (private.in_conversation(p_conv) or private.is_admin()) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return jsonb_build_object('conversation', to_jsonb(c), 'read_only', private.conversation_read_only(p_conv),
    'monitored', true, 'viewer_is_admin', private.is_admin() and not private.in_conversation(p_conv),
    'me', auth.uid());
end $$;

create or replace function public.chat_mark_read(p_conv uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_conversation(p_conv) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  insert into public.conversation_reads (conversation_id, user_id) values (p_conv, auth.uid())
  on conflict (conversation_id, user_id) do update set last_read_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.chat_report(p_message bigint, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_conv uuid;
begin
  perform private.require_signed_in();
  select conversation_id into v_conv from public.messages where id = p_message;
  if v_conv is null or not private.in_conversation(v_conv) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  insert into public.message_reports (message_id, reason) values (p_message, left(p_reason, 500))
  on conflict (message_id, reporter_id) do nothing;
  perform private.notify_admins('system', 'بلاغ عن رسالة', left(p_reason, 140), jsonb_build_object('route', '/admin/chats'));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_chat_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'student_id', r.student_id, 'student_name', private.user_display_name(r.student_id),
        'teacher_id', r.teacher_id, 'teacher_name', tp.display_name, 'message', r.message, 'created_at', r.created_at,
        'subscribed', private.has_active_subscription(r.student_id)) order by r.created_at)
      from public.chat_requests r join public.teacher_profiles tp on tp.user_id = r.teacher_id where r.status = 'pending'), '[]'),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', mr.id, 'reason', mr.reason, 'created_at', mr.created_at,
        'message_id', m.id, 'body', m.body, 'conversation_id', m.conversation_id, 'sender_name', private.user_display_name(m.sender_id)) order by mr.created_at)
      from public.message_reports mr join public.messages m on m.id = mr.message_id where mr.status = 'open'), '[]'),
    'conversations', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'student_name', c.student_name, 'teacher_name', c.teacher_name,
        'last_message_at', c.last_message_at, 'closed_at', c.closed_at) order by c.last_message_at desc nulls last)
      from public.conversations c), '[]'));
end $$;

create or replace function public.admin_chat_action(p_action text, p_id text, p_value text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  case p_action
    when 'resolve_report' then update public.message_reports set status = coalesce(p_value, 'resolved'), resolved_by = auth.uid() where id = p_id::uuid;
    when 'delete_message' then update public.messages set deleted_at = now() where id = p_id::bigint;
    when 'close_conversation' then update public.conversations set closed_at = now() where id = p_id::uuid;
    when 'reopen_conversation' then update public.conversations set closed_at = null where id = p_id::uuid;
    else raise exception 'INVALID_ACTION' using errcode = '22023';
  end case;
  perform private.audit('chat.' || p_action, 'chat', p_id, jsonb_build_object('value', p_value));
  return jsonb_build_object('ok', true);
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
