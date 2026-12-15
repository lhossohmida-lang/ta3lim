-- 0015 · Function privileges (D-049)
-- Until now every migration ended with `grant execute on all functions in schema public to anon, ...`
-- and PostgreSQL grants EXECUTE to PUBLIC by default, so a visitor could call 88 of 92 API functions
-- (each one still checks auth.uid() and the role itself, but the surface was far larger than needed).
--
-- After this migration:
--   * anon (visitor)            → only server_time(), latest_release(), release_history();
--   * authenticated (signed in) → every API function except the internal ones below;
--   * service_role              → every API function (Edge Functions, CI release script);
--   * internal functions        → run_scheduled_jobs(), release_register(), live_attach_stream()
--                                  and the *_legacy copies: service role or owner only.
--
-- The schema `private` is NOT touched: RLS policies that visitors evaluate (app_settings, releases)
-- call private helpers, and triggers on auth.users run private SECURITY DEFINER functions.
--
-- Rule for every later migration that creates or replaces a function in `public`: end it with
--   select private.apply_api_grants();
-- tests/db/migrations.test.ts compares the functions a visitor can call with the exact allowlist, so a
-- forgotten line fails the build instead of reopening the surface.

create or replace function private.apply_api_grants() returns void
language plpgsql set search_path = '' as $$
declare f regprocedure;
begin
  revoke execute on all functions in schema public from public, anon;
  grant execute on all functions in schema public to authenticated, service_role;

  -- internal: Edge Functions and CI use the service role; the cron job runs as the owner
  revoke execute on function public.run_scheduled_jobs() from authenticated;
  revoke execute on function public.release_register(text, text, text, integer, text, text, bigint, text, text)
    from authenticated;
  revoke execute on function public.live_attach_stream(uuid, text, text, text, text, text) from authenticated;
  -- superseded copies kept by 0014 stay closed to every client role
  for f in
    select p.oid::regprocedure from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like '%\_legacy'
  loop
    execute format('revoke execute on function %s from authenticated', f);
  end loop;

  -- what a visitor needs before signing in: the server clock and the update channel
  grant execute on function public.server_time() to anon;
  grant execute on function public.latest_release(text, text) to anon;
  grant execute on function public.release_history(text, text) to anon;
end $$;

-- only the migration owner runs it
revoke all on function private.apply_api_grants() from public, anon, authenticated, service_role;

select private.apply_api_grants();
