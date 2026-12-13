-- Restrict student game actions at the database boundary as well as in routes.
create or replace function private.is_student() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role() = 'student', false);
$$;

create or replace function private.require_student() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_signed_in();
  if not private.is_student() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

create or replace function public.set_game_profile(p_nickname text, p_avatar_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_student(); v_nick text := btrim(p_nickname); gp public.game_profiles;
begin
  if v_nick !~ '^[A-Za-z0-9_ء-ي]{3,20}$' then raise exception 'INVALID_NICKNAME' using errcode = '22023'; end if;
  if v_nick ~ '[0-9]{5,}' then raise exception 'INVALID_NICKNAME' using errcode = '22023'; end if;
  if exists (select 1 from public.game_profiles where lower(nickname) = lower(v_nick) and user_id <> v_uid) then
    raise exception 'NICKNAME_TAKEN' using errcode = '23505';
  end if;
  insert into public.game_profiles (user_id, nickname, avatar_key) values (v_uid, v_nick, coalesce(nullif(p_avatar_key, ''), 'owl'))
  on conflict (user_id) do update set nickname = excluded.nickname, avatar_key = excluded.avatar_key
  returning * into gp;
  return to_jsonb(gp);
end $$;

create or replace function public.game_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_student();
begin
  return jsonb_build_object(
    'profile', (select to_jsonb(gp) from public.game_profiles gp where gp.user_id = v_uid),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('key', b.key, 'name_ar', b.name_ar, 'name_fr', b.name_fr,
        'description_ar', b.description_ar, 'icon', b.icon, 'awarded_at', ub.awarded_at) order by b.sort)
      from public.badges b left join public.user_badges ub on ub.badge_key = b.key and ub.user_id = v_uid), '[]'),
    'active_match', private.active_match_of(v_uid),
    'subscribed', private.has_active_subscription(v_uid));
end $$;

create or replace function public.game_queue_join(p_type public.game_type) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_student();
  me public.game_profiles := private.my_game_profile();
  opp record; v_match uuid; v_start timestamptz;
begin
  v_match := private.active_match_of(v_uid);
  if v_match is not null then return jsonb_build_object('status', 'matched', 'match_id', v_match); end if;

  delete from public.game_queue where enqueued_at < now() - interval '60 seconds';
  select q.user_id, gp.nickname, gp.avatar_key into opp
  from public.game_queue q join public.game_profiles gp on gp.user_id = q.user_id
  where q.game_type = p_type and q.user_id <> v_uid
  order by q.enqueued_at limit 1 for update of q skip locked;

  if found then
    delete from public.game_queue where user_id in (v_uid, opp.user_id);
    v_start := now() + interval '3 seconds';
    insert into public.game_matches (game_type, rounds, round_seconds, started_at)
    values (p_type, 8, private.game_round_seconds(p_type), v_start) returning id into v_match;
    insert into public.game_match_players (match_id, user_id, nickname, avatar_key) values
      (v_match, v_uid, me.nickname, me.avatar_key), (v_match, opp.user_id, opp.nickname, opp.avatar_key);
    perform private.game_create_rounds(v_match, p_type, 8, v_start);
    return jsonb_build_object('status', 'matched', 'match_id', v_match);
  end if;

  insert into public.game_queue (user_id, game_type) values (v_uid, p_type)
  on conflict (user_id) do update set game_type = excluded.game_type,
    enqueued_at = case when public.game_queue.game_type = excluded.game_type then public.game_queue.enqueued_at else now() end;
  return jsonb_build_object('status', 'waiting', 'since', (select enqueued_at from public.game_queue where user_id = v_uid));
end $$;

create or replace function public.game_queue_leave() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_student();
  delete from public.game_queue where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.game_start_ghost(p_type public.game_type) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_student();
  me public.game_profiles := private.my_game_profile();
  v_src_player uuid; v_src_match uuid; v_src_nick text; v_src_avatar text; v_src_rounds int;
  v_match uuid; v_start timestamptz := now() + interval '3 seconds';
  v_ghost uuid; v_secs int := private.game_round_seconds(p_type); r record; k int; v_correct boolean; v_elapsed int;
begin
  v_match := private.active_match_of(v_uid);
  if v_match is not null then return jsonb_build_object('status', 'matched', 'match_id', v_match); end if;
  delete from public.game_queue where user_id = v_uid;

  select p.id, p.match_id, p.nickname, p.avatar_key, m.rounds
    into v_src_player, v_src_match, v_src_nick, v_src_avatar, v_src_rounds
  from public.game_match_players p join public.game_matches m on m.id = p.match_id
  where m.game_type = p_type and m.status = 'finished' and not p.is_ghost and p.user_id is distinct from v_uid
    and (select count(*) from public.game_rounds gr where gr.match_id = m.id) = m.rounds
  order by random() limit 1;

  insert into public.game_matches (game_type, rounds, round_seconds, is_ghost, ghost_of, started_at)
  values (p_type, coalesce(v_src_rounds, 8), v_secs, true, v_src_match, v_start) returning id into v_match;
  insert into public.game_match_players (match_id, user_id, nickname, avatar_key) values (v_match, v_uid, me.nickname, me.avatar_key);

  if v_src_match is not null then
    insert into public.game_match_players (match_id, user_id, is_ghost, nickname, avatar_key)
    values (v_match, null, true, v_src_nick, v_src_avatar) returning id into v_ghost;
    insert into public.game_rounds (match_id, idx, payload, answer, starts_at, ends_at)
    select v_match, gr.idx, gr.payload, gr.answer,
           v_start + make_interval(secs => gr.idx * (v_secs + 2)), v_start + make_interval(secs => gr.idx * (v_secs + 2) + v_secs)
    from public.game_rounds gr where gr.match_id = v_src_match;
    -- the ghost's answers are scheduled in the future and only count once their time has passed
    insert into public.game_answers (match_id, idx, player_id, answer, is_correct, points, elapsed_ms, answered_at)
    select v_match, ga.idx, v_ghost, ga.answer, ga.is_correct, ga.points, ga.elapsed_ms,
           v_start + make_interval(secs => ga.idx * (v_secs + 2)) + make_interval(secs => ga.elapsed_ms / 1000.0)
    from public.game_answers ga where ga.match_id = v_src_match and ga.player_id = v_src_player;
  else
    -- empty platform: a practice ghost with human-like accuracy and timing
    insert into public.game_match_players (match_id, user_id, is_ghost, nickname, avatar_key)
    values (v_match, null, true, 'شبح_التدريب', 'ghost') returning id into v_ghost;
    perform private.game_create_rounds(v_match, p_type, 8, v_start);
    for r in select * from public.game_rounds where match_id = v_match loop
      v_correct := random() < 0.65;
      v_elapsed := 1500 + floor(random() * (v_secs - 3) * 1000)::int;
      insert into public.game_answers (match_id, idx, player_id, answer, is_correct, points, elapsed_ms, answered_at)
      values (v_match, r.idx, v_ghost, case when v_correct then r.answer -> 'value' end, v_correct,
              case when v_correct then 100 + floor(50 * (1 - v_elapsed / (v_secs * 1000.0)))::int else 0 end,
              v_elapsed, r.starts_at + make_interval(secs => v_elapsed / 1000.0));
    end loop;
  end if;
  return jsonb_build_object('status', 'matched', 'match_id', v_match, 'ghost', true);
end $$;

create or replace function public.game_state(p_match uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_student();
  m public.game_matches; me_id uuid; cur public.game_rounds; prev public.game_rounds;
begin
  select id into me_id from public.game_match_players where match_id = p_match and user_id = v_uid and not is_ghost;
  if me_id is null then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  perform private.game_finish_if_done(p_match);
  select * into m from public.game_matches where id = p_match;
  select * into cur from public.game_rounds where match_id = p_match and now() >= starts_at - interval '2 seconds' and now() < ends_at
    order by idx limit 1;
  select * into prev from public.game_rounds where match_id = p_match and ends_at <= now() order by idx desc limit 1;
  return jsonb_build_object(
    'match', jsonb_build_object('id', m.id, 'game_type', m.game_type, 'status', m.status, 'rounds', m.rounds,
                                'round_seconds', m.round_seconds, 'is_ghost', m.is_ghost, 'started_at', m.started_at, 'ended_at', m.ended_at),
    'server_now', now(),
    'me', me_id,
    'players', (select jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar_key', p.avatar_key, 'is_ghost', p.is_ghost,
                  'is_me', p.id = me_id,
                  'score', coalesce((select sum(a.points) from public.game_answers a where a.player_id = p.id and a.answered_at <= now()), 0),
                  'correct', coalesce((select count(*) from public.game_answers a where a.player_id = p.id and a.is_correct and a.answered_at <= now()), 0))
                  order by p.joined_at)
                from public.game_match_players p where p.match_id = p_match),
    'round', case when cur.match_id is null then null else jsonb_build_object(
        'idx', cur.idx, 'starts_at', cur.starts_at, 'ends_at', cur.ends_at,
        'payload', case when now() >= cur.starts_at then cur.payload end,
        'my_answer', (select jsonb_build_object('answer', a.answer, 'is_correct', a.is_correct, 'points', a.points)
                      from public.game_answers a where a.match_id = p_match and a.idx = cur.idx and a.player_id = me_id)) end,
    'previous', case when prev.match_id is null then null else jsonb_build_object('idx', prev.idx, 'answer', prev.answer) end,
    'next_starts_at', (select min(starts_at) from public.game_rounds where match_id = p_match and starts_at > now()));
end $$;

create or replace function public.game_answer(p_match uuid, p_idx int, p_answer jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_student();
  me_id uuid; r public.game_rounds; v_elapsed int; v_correct boolean; v_points int; v_total int;
begin
  select id into me_id from public.game_match_players where match_id = p_match and user_id = v_uid and not is_ghost;
  if me_id is null then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if (select status from public.game_matches where id = p_match) <> 'active' then raise exception 'MATCH_OVER' using errcode = '55000'; end if;
  select * into r from public.game_rounds where match_id = p_match and idx = p_idx;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if now() < r.starts_at then raise exception 'ROUND_NOT_STARTED' using errcode = '55000'; end if;
  if now() > r.ends_at then raise exception 'ROUND_OVER' using errcode = '55000'; end if;
  v_elapsed := floor(extract(epoch from now() - r.starts_at) * 1000)::int;
  if v_elapsed < 250 then raise exception 'TOO_FAST' using errcode = '55000'; end if;
  v_total := extract(epoch from r.ends_at - r.starts_at)::int * 1000;
  v_correct := p_answer = r.answer -> 'value';
  v_points := case when v_correct then 100 + floor(50 * greatest(0, 1 - v_elapsed::numeric / v_total))::int else 0 end;
  begin
    insert into public.game_answers (match_id, idx, player_id, answer, is_correct, points, elapsed_ms)
    values (p_match, p_idx, me_id, p_answer, v_correct, v_points, v_elapsed);
  exception when unique_violation then
    raise exception 'ALREADY_ANSWERED' using errcode = '23505';
  end;
  update public.game_match_players set score = score + v_points, correct = correct + case when v_correct then 1 else 0 end where id = me_id;
  return jsonb_build_object('is_correct', v_correct, 'points', v_points, 'correct_value', r.answer -> 'value',
                            'explanation', r.answer -> 'explanation');
end $$;

create or replace function public.game_leaderboard(p_type public.game_type default null, p_scope text default 'week') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz;
begin
  perform private.require_student();
  if p_scope = 'all' and p_type is null then
    -- all-time ranking uses the durable totals (raw answers are purged after 60 days)
    return jsonb_build_object('from', null, 'rows', coalesce((select jsonb_agg(x order by x.rank) from (
      select rank() over (order by gp.total_points desc) as rank, gp.nickname, gp.avatar_key, gp.total_points as points,
             gp.matches_played as matches, gp.user_id = auth.uid() as is_me
      from public.game_profiles gp where gp.total_points > 0 order by gp.total_points desc limit 50) x), '[]'));
  end if;
  v_from := case when p_scope = 'week'
                 then (date_trunc('week', now() at time zone 'Africa/Algiers')) at time zone 'Africa/Algiers'
                 else '-infinity'::timestamptz end;
  return jsonb_build_object('from', v_from, 'rows', coalesce((
    select jsonb_agg(x order by x.rank) from (
      select rank() over (order by sum(a.points) desc) as rank, gp.nickname, gp.avatar_key,
             sum(a.points)::int as points, count(distinct p.match_id) as matches, p.user_id = auth.uid() as is_me
      from public.game_answers a
      join public.game_match_players p on p.id = a.player_id and not p.is_ghost and p.user_id is not null
      join public.game_matches m on m.id = a.match_id and m.status = 'finished'
      join public.game_profiles gp on gp.user_id = p.user_id
      where a.answered_at >= v_from and (p_type is null or m.game_type = p_type)
      group by p.user_id, gp.nickname, gp.avatar_key
      order by points desc limit 50) x), '[]'));
end $$;

create or replace function public.game_history() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_student();
begin
  return (
    select coalesce(jsonb_agg(x order by x.started_at desc), '[]'::jsonb) from (
      select m.id, m.game_type, m.status, m.is_ghost, m.started_at, me.score, me.correct, m.rounds,
             (select o.nickname from public.game_match_players o where o.match_id = m.id and o.id <> me.id limit 1) as opponent,
             (select o.score from public.game_match_players o where o.match_id = m.id and o.id <> me.id limit 1) as opponent_score
      from public.game_match_players me join public.game_matches m on m.id = me.match_id
      where me.user_id = v_uid and not me.is_ghost
      order by m.started_at desc limit 30) x
  );
end $$;

drop policy game_profiles_select on public.game_profiles;
create policy game_profiles_select on public.game_profiles for select to authenticated using (private.is_student());
drop policy game_matches_select on public.game_matches;
create policy game_matches_select on public.game_matches for select to authenticated using (private.is_student() and private.in_match(id));
drop policy game_players_select on public.game_match_players;
create policy game_players_select on public.game_match_players for select to authenticated using (private.is_student() and private.in_match(match_id));
drop policy badges_select on public.badges;
create policy badges_select on public.badges for select to authenticated using (private.is_student());
drop policy user_badges_select on public.user_badges;
create policy user_badges_select on public.user_badges for select to authenticated using (private.is_student());
