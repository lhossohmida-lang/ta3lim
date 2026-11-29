-- 0007_games.sql — server-authoritative competitive games (open to non-subscribers).
-- Questions, timing and scoring live here. Clients only ever see the current round's payload.

create table public.game_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  nickname text not null check (nickname ~ '^[A-Za-z0-9_ء-ي]{3,20}$'),
  avatar_key text not null default 'owl' check (char_length(avatar_key) <= 30),
  total_points int not null default 0,
  matches_played int not null default 0,
  matches_won int not null default 0,
  created_at timestamptz not null default now()
);
create unique index game_profiles_nickname_unique on public.game_profiles (lower(nickname));

create table public.game_bank (
  id uuid primary key default gen_random_uuid(),
  game_type public.game_type not null check (game_type in ('logic', 'culture')),
  difficulty smallint not null default 1 check (difficulty between 1 and 3),
  prompt text not null,
  options jsonb not null,
  answer jsonb not null,
  explanation text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.game_matches (
  id uuid primary key default gen_random_uuid(),
  game_type public.game_type not null,
  status public.match_status not null default 'active',
  rounds int not null default 8,
  round_seconds int not null default 10,
  is_ghost boolean not null default false,
  ghost_of uuid references public.game_matches (id) on delete set null,
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index game_matches_type_idx on public.game_matches (game_type, status, ended_at desc);

create table public.game_match_players (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.game_matches (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  is_ghost boolean not null default false,
  nickname text not null,
  avatar_key text not null default 'owl',
  score int not null default 0,
  correct int not null default 0,
  joined_at timestamptz not null default now()
);
create unique index game_players_unique on public.game_match_players (match_id, user_id) where not is_ghost;
create index game_players_user_idx on public.game_match_players (user_id);

create table public.game_rounds (
  match_id uuid not null references public.game_matches (id) on delete cascade,
  idx int not null,
  payload jsonb not null,
  answer jsonb not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  primary key (match_id, idx)
);

create table public.game_answers (
  match_id uuid not null references public.game_matches (id) on delete cascade,
  idx int not null,
  player_id uuid not null references public.game_match_players (id) on delete cascade,
  answer jsonb,
  is_correct boolean not null default false,
  points int not null default 0,
  elapsed_ms int not null,
  answered_at timestamptz not null default now(),
  primary key (match_id, idx, player_id)
);
create index game_answers_time_idx on public.game_answers (answered_at);

create table public.game_queue (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  game_type public.game_type not null,
  enqueued_at timestamptz not null default now()
);

create table public.badges (
  key text primary key,
  name_ar text not null,
  name_fr text not null,
  description_ar text not null,
  icon text not null default 'award',
  sort int not null default 0
);

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_key text not null references public.badges (key) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_key)
);

insert into public.badges (key, name_ar, name_fr, description_ar, icon, sort) values
  ('first_match', 'البداية', 'Premier pas', 'أكملت أول مباراة', 'flag', 1),
  ('first_win', 'أول فوز', 'Première victoire', 'فزت في أول مباراة', 'trophy', 2),
  ('ten_matches', 'مثابر', 'Persévérant', 'أكملت 10 مباريات', 'flame', 3),
  ('perfect', 'علامة كاملة', 'Sans faute', 'أجبت على كل الجولات بشكل صحيح', 'star', 4),
  ('speedster', 'سريع البديهة', 'Éclair', 'أجبت بشكل صحيح في أقل من ثانيتين 5 مرات في مباراة', 'zap', 5),
  ('points_1000', 'ألف نقطة', '1000 points', 'جمعت 1000 نقطة', 'gem', 6),
  ('points_10000', 'عشرة آلاف', '10 000 points', 'جمعت 10000 نقطة', 'crown', 7);

-- ───────────────────────── generators ─────────────────────────
create or replace function private.shuffle_jsonb(p jsonb) returns jsonb
language sql volatile set search_path = '' as $$
  select coalesce(jsonb_agg(e order by random()), '[]'::jsonb) from jsonb_array_elements(p) e;
$$;

create or replace function private.num_options(p_correct int, p_spread int) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare v int[] := array[p_correct]; c int; guard int := 0;
begin
  while array_length(v, 1) < 4 and guard < 50 loop
    c := p_correct + (floor(random() * (2 * p_spread + 1)) - p_spread)::int;
    if c <> p_correct and not c = any (v) and c >= 0 then v := v || c; end if;
    guard := guard + 1;
  end loop;
  while array_length(v, 1) < 4 loop v := v || (p_correct + array_length(v, 1) * 3); end loop;
  return private.shuffle_jsonb(to_jsonb(v));
end $$;

-- Returns {payload, answer} for one round.
create or replace function private.game_generate(p_type public.game_type, p_idx int, p_used uuid[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  a int; b int; op int; res int; d int; start int; seq jsonb; nxt int; geo boolean;
  syms text[] := array['🍎','🚗','⭐','🐟','🌙','🎈','📘','⚽','🌵','🔑','🎵','🐢'];
  pick text[]; k int; q public.game_bank; lvl int := 1 + (p_idx / 3);
begin
  if p_type = 'mental_math' then
    op := floor(random() * 4)::int;
    if op = 0 then a := 10 + floor(random() * 40 * lvl)::int; b := 5 + floor(random() * 40 * lvl)::int; res := a + b;
      return jsonb_build_object('payload', jsonb_build_object('prompt', a || ' + ' || b || ' = ?', 'options', private.num_options(res, 10)), 'answer', jsonb_build_object('value', res));
    elsif op = 1 then a := 30 + floor(random() * 50 * lvl)::int; b := 5 + floor(random() * 20)::int; res := a - b;
      return jsonb_build_object('payload', jsonb_build_object('prompt', a || ' − ' || b || ' = ?', 'options', private.num_options(res, 10)), 'answer', jsonb_build_object('value', res));
    elsif op = 2 then a := 2 + floor(random() * (8 + lvl * 2))::int; b := 2 + floor(random() * 9)::int; res := a * b;
      return jsonb_build_object('payload', jsonb_build_object('prompt', a || ' × ' || b || ' = ?', 'options', private.num_options(res, 8)), 'answer', jsonb_build_object('value', res));
    else b := 2 + floor(random() * 9)::int; res := 2 + floor(random() * (8 + lvl * 2))::int; a := b * res;
      return jsonb_build_object('payload', jsonb_build_object('prompt', a || ' ÷ ' || b || ' = ?', 'options', private.num_options(res, 5)), 'answer', jsonb_build_object('value', res));
    end if;

  elsif p_type = 'pattern' then
    geo := random() < 0.3;
    start := 1 + floor(random() * 9)::int;
    if geo then d := 2 + floor(random() * 2)::int; else d := 2 + floor(random() * (5 + lvl * 2))::int; end if;
    seq := '[]';
    for k in 0..3 loop
      seq := seq || to_jsonb(case when geo then start * (d ^ k)::int else start + d * k end);
    end loop;
    nxt := case when geo then start * (d ^ 4)::int else start + d * 4 end;
    return jsonb_build_object('payload', jsonb_build_object('prompt', 'ما العدد التالي؟', 'sequence', seq, 'options', private.num_options(nxt, greatest(d, 4))),
      'answer', jsonb_build_object('value', nxt));

  elsif p_type = 'memory' then
    select array_agg(s) into pick from (select s from unnest(syms) s order by random() limit 4 + least(lvl, 3)) x;
    k := 1 + floor(random() * array_length(pick, 1))::int;
    return jsonb_build_object('payload', jsonb_build_object('prompt', 'ما الرمز الذي كان في الموضع ' || k || '؟',
        'sequence', to_jsonb(pick), 'reveal_ms', 3000 + 400 * array_length(pick, 1),
        'options', private.shuffle_jsonb((select jsonb_agg(s) from (select s from unnest(syms) s where s <> pick[k] order by random() limit 3) y) || to_jsonb(pick[k]))),
      'answer', jsonb_build_object('value', pick[k]));

  else -- logic | culture: from the bank, avoiding repeats inside the match
    select * into q from public.game_bank
     where game_type = p_type and is_active and not (id = any (coalesce(p_used, '{}')))
     order by random() limit 1;
    if not found then
      select * into q from public.game_bank where game_type = p_type and is_active order by random() limit 1;
    end if;
    if not found then raise exception 'GAME_BANK_EMPTY' using errcode = '55000'; end if;
    return jsonb_build_object('payload', jsonb_build_object('prompt', q.prompt, 'options', private.shuffle_jsonb(q.options), 'bank_id', q.id),
      'answer', jsonb_build_object('value', q.answer, 'explanation', q.explanation));
  end if;
end $$;

create or replace function private.game_round_seconds(p_type public.game_type) returns int
language sql immutable set search_path = '' as $$
  select case p_type when 'memory' then 15 when 'logic' then 15 else 10 end;
$$;

create or replace function private.game_create_rounds(p_match uuid, p_type public.game_type, p_rounds int, p_start timestamptz) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare i int; g jsonb; used uuid[] := '{}'; secs int := private.game_round_seconds(p_type);
begin
  for i in 0..p_rounds - 1 loop
    g := private.game_generate(p_type, i, used);
    if g -> 'payload' ? 'bank_id' then used := used || (g -> 'payload' ->> 'bank_id')::uuid; end if;
    insert into public.game_rounds (match_id, idx, payload, answer, starts_at, ends_at)
    values (p_match, i, (g -> 'payload') - 'bank_id', g -> 'answer',
            p_start + make_interval(secs => i * (secs + 2)), p_start + make_interval(secs => i * (secs + 2) + secs));
  end loop;
end $$;

create or replace function private.my_game_profile() returns public.game_profiles
language plpgsql stable security definer set search_path = '' as $$
declare gp public.game_profiles;
begin
  select * into gp from public.game_profiles where user_id = auth.uid();
  if not found then raise exception 'NEEDS_GAME_PROFILE' using errcode = '55000'; end if;
  return gp;
end $$;

create or replace function private.active_match_of(p_user uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.game_matches m join public.game_match_players p on p.match_id = m.id
  where p.user_id = p_user and not p.is_ghost and m.status = 'active'
    and m.started_at > now() - interval '30 minutes'
  order by m.started_at desc limit 1;
$$;

-- ───────────────────────── RLS (read-only for clients; writes via RPC) ─────────────────────────
alter table public.game_profiles enable row level security;
alter table public.game_bank enable row level security;
alter table public.game_matches enable row level security;
alter table public.game_match_players enable row level security;
alter table public.game_rounds enable row level security;
alter table public.game_answers enable row level security;
alter table public.game_queue enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;

create policy game_profiles_select on public.game_profiles for select to authenticated using (true);
create policy game_bank_admin on public.game_bank for all to authenticated using (private.is_admin()) with check (private.is_admin());
create or replace function private.in_match(p_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.game_match_players p where p.match_id = p_match and p.user_id = auth.uid() and not p.is_ghost);
$$;

create policy game_matches_select on public.game_matches for select to authenticated using (private.in_match(id));
-- nickname/avatar/score only: no personal data lives in this table
create policy game_players_select on public.game_match_players for select to authenticated using (private.in_match(match_id));
create policy badges_select on public.badges for select to authenticated using (true);
create policy user_badges_select on public.user_badges for select to authenticated using (true);

-- ───────────────────────── API ─────────────────────────
create or replace function public.set_game_profile(p_nickname text, p_avatar_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in(); v_nick text := btrim(p_nickname); gp public.game_profiles;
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
declare v_uid uuid := private.require_signed_in();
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
  v_uid uuid := private.require_signed_in();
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
  delete from public.game_queue where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- No opponent: replay a real past match (same questions, same answer timings) as a ghost.
create or replace function public.game_start_ghost(p_type public.game_type) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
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

create or replace function private.game_finish_if_done(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.game_matches; v_last timestamptz; p record; v_top int; v_win boolean; v_rounds int;
begin
  select * into m from public.game_matches where id = p_match for update;
  if m.status <> 'active' then return; end if;
  select max(ends_at), count(*) into v_last, v_rounds from public.game_rounds where match_id = p_match;
  if v_last is null or now() < v_last then return; end if;

  update public.game_match_players gp set
    score = coalesce((select sum(points) from public.game_answers a where a.player_id = gp.id), 0),
    correct = coalesce((select count(*) from public.game_answers a where a.player_id = gp.id and a.is_correct), 0)
  where gp.match_id = p_match;
  update public.game_matches set status = 'finished', ended_at = now() where id = p_match;

  select max(score) into v_top from public.game_match_players where match_id = p_match;
  for p in select * from public.game_match_players where match_id = p_match and not is_ghost and user_id is not null loop
    v_win := p.score = v_top and (select count(*) from public.game_match_players where match_id = p_match and score = v_top) = 1;
    update public.game_profiles set total_points = total_points + p.score, matches_played = matches_played + 1,
      matches_won = matches_won + case when v_win then 1 else 0 end
    where user_id = p.user_id;
    insert into public.user_badges (user_id, badge_key) values (p.user_id, 'first_match') on conflict do nothing;
    if v_win then insert into public.user_badges (user_id, badge_key) values (p.user_id, 'first_win') on conflict do nothing; end if;
    if p.correct = v_rounds then insert into public.user_badges (user_id, badge_key) values (p.user_id, 'perfect') on conflict do nothing; end if;
    if (select count(*) from public.game_answers a where a.player_id = p.id and a.is_correct and a.elapsed_ms < 2000) >= 5 then
      insert into public.user_badges (user_id, badge_key) values (p.user_id, 'speedster') on conflict do nothing;
    end if;
    insert into public.user_badges (user_id, badge_key)
    select p.user_id, b from (values ('ten_matches', 10), ('points_1000', 1000), ('points_10000', 10000)) v(b, n)
    join public.game_profiles gp on gp.user_id = p.user_id
    where (v.b = 'ten_matches' and gp.matches_played >= v.n) or (v.b <> 'ten_matches' and gp.total_points >= v.n)
    on conflict do nothing;
  end loop;
end $$;

-- Full match state for a participant. Opponent points count only once answered_at has passed (ghost replay).
create or replace function public.game_state(p_match uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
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
  v_uid uuid := private.require_signed_in();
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

-- Weekly leaderboard (week starts Monday, Africa/Algiers). Ghost replays never count.
create or replace function public.game_leaderboard(p_type public.game_type default null, p_scope text default 'week') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz;
begin
  perform private.require_signed_in();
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
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.started_at desc), '[]'::jsonb) from (
    select m.id, m.game_type, m.status, m.is_ghost, m.started_at, me.score, me.correct, m.rounds,
           (select o.nickname from public.game_match_players o where o.match_id = m.id and o.id <> me.id limit 1) as opponent,
           (select o.score from public.game_match_players o where o.match_id = m.id and o.id <> me.id limit 1) as opponent_score
    from public.game_match_players me join public.game_matches m on m.id = me.match_id
    where me.user_id = auth.uid() and not me.is_ghost
    order by m.started_at desc limit 30) x;
$$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
