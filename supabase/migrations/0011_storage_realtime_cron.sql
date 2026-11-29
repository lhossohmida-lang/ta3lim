-- 0011_storage_realtime_cron.sql — storage buckets + object policies, realtime publication, pg_cron schedule.

create or replace function private.uuid_or_null(p text) returns uuid
language sql immutable set search_path = '' as $$
  select case when p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p::uuid end;
$$;

create or replace function private.first_folder(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select private.uuid_or_null(split_part(p_name, '/', 1));
$$;

create or replace function private.can_read_submission_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.first_folder(p_name) = auth.uid()
      or exists (select 1 from public.submission_pages sp join public.exam_submissions es on es.id = sp.submission_id
                 where sp.path = p_name and private.can_manage_lesson(es.lesson_id));
$$;

create or replace function private.can_access_voice_note(p_name text, p_write boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exam_submissions es
                 where es.id = private.first_folder(p_name)
                   and (private.can_manage_lesson(es.lesson_id) or (not p_write and es.user_id = auth.uid())));
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('lesson-content', 'lesson-content', false, 2147483648, null),
  ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']),
  ('submissions', 'submissions', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('voice-notes', 'voice-notes', false, 20971520, array['audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav']),
  ('chat-images', 'chat-images', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('exam-bank', 'exam-bank', false, 209715200, array['application/pdf', 'video/mp4', 'image/jpeg', 'image/png']),
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('teacher-media', 'teacher-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('releases', 'releases', true, 524288000, null)
on conflict (id) do nothing;

-- lesson-content/{lesson_id}/...
create policy "lesson content read" on storage.objects for select to authenticated
  using (bucket_id = 'lesson-content' and private.can_access_lesson_content(private.first_folder(name)));
create policy "lesson content write" on storage.objects for insert to authenticated
  with check (bucket_id = 'lesson-content' and private.can_manage_lesson(private.first_folder(name)));
create policy "lesson content update" on storage.objects for update to authenticated
  using (bucket_id = 'lesson-content' and private.can_manage_lesson(private.first_folder(name)));
create policy "lesson content delete" on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-content' and private.can_manage_lesson(private.first_folder(name)));

-- receipts/{user_id}/...
create policy "receipts read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (private.first_folder(name) = auth.uid() or private.is_admin()));
create policy "receipts write" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and private.first_folder(name) = auth.uid());

-- submissions/{user_id}/{client_id}/n.jpg
create policy "submissions read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and private.can_read_submission_file(name));
create policy "submissions write" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and private.first_folder(name) = auth.uid());
create policy "submissions delete" on storage.objects for delete to authenticated
  using (bucket_id = 'submissions' and private.first_folder(name) = auth.uid());

-- voice-notes/{submission_id}/...
create policy "voice read" on storage.objects for select to authenticated
  using (bucket_id = 'voice-notes' and private.can_access_voice_note(name, false));
create policy "voice write" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice-notes' and private.can_access_voice_note(name, true));

-- chat-images/{conversation_id}/...
create policy "chat images read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and (private.in_conversation(private.first_folder(name)) or private.is_admin()));
create policy "chat images write" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and private.in_conversation(private.first_folder(name))
              and not private.conversation_read_only(private.first_folder(name)));

-- exam-bank/{exam_id}/...
create policy "bank read" on storage.objects for select to authenticated
  using (bucket_id = 'exam-bank' and (private.is_staff()
         or (private.has_active_subscription(auth.uid()) and private.current_device_ok())));
create policy "bank write" on storage.objects for insert to authenticated
  with check (bucket_id = 'exam-bank' and private.is_admin());
create policy "bank delete" on storage.objects for delete to authenticated
  using (bucket_id = 'exam-bank' and private.is_admin());

-- avatars/{user_id}/..., teacher-media/{user_id}/... (public buckets: read via public URL)
create policy "public media read" on storage.objects for select to anon, authenticated
  using (bucket_id in ('avatars', 'teacher-media', 'releases'));
create policy "avatars write" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and private.first_folder(name) = auth.uid());
create policy "avatars update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and private.first_folder(name) = auth.uid());
create policy "teacher media write" on storage.objects for insert to authenticated
  with check (bucket_id = 'teacher-media' and (private.first_folder(name) = auth.uid() or private.is_admin()) and private.is_staff());
create policy "teacher media update" on storage.objects for update to authenticated
  using (bucket_id = 'teacher-media' and (private.first_folder(name) = auth.uid() or private.is_admin()) and private.is_staff());

-- Realtime (Supabase only; skipped where the publication does not exist)
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['messages', 'live_messages', 'live_sessions', 'notifications', 'conversations', 'game_match_players'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

-- Scheduled jobs every 5 minutes (Supabase pg_cron; skipped where unavailable)
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('ta3lim-jobs', '*/5 * * * *',
    $cmd$select set_config('app.internal', 'on', false); select public.run_scheduled_jobs();$cmd$);
exception when others then
  raise notice 'pg_cron unavailable, schedule run_scheduled_jobs() externally: %', sqlerrm;
end $$;

grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
