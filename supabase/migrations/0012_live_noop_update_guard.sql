-- live_join/live_heartbeat touch peak_viewers even when the maximum is unchanged.
-- Realtime publishes live_sessions, so emitting these no-op UPDATEs would make every
-- live page refetch live_join repeatedly. Keep real session changes and suppress no-op rows.
create or replace function private.skip_noop_live_session_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new is not distinct from old then
    return null;
  end if;
  return new;
end $$;

create trigger live_sessions_skip_noop_update
before update on public.live_sessions
for each row execute function private.skip_noop_live_session_update();
