-- 0003_assessments.sql — QCM, paper exams, grading, deadlines, exemptions.

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 2000),
  image_path text,
  multi_correct boolean not null default false,
  explanation text not null default '' check (char_length(explanation) <= 4000),
  points numeric(6,2) not null default 1 check (points > 0),
  order_index int not null default 0,
  created_at timestamptz not null default now()
);
create index quiz_questions_lesson_idx on public.quiz_questions (lesson_id, order_index);

create table public.quiz_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 1000),
  image_path text,
  is_correct boolean not null default false,
  order_index int not null default 0
);
create index quiz_options_question_idx on public.quiz_options (question_id, order_index);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null unique,
  started_at timestamptz,
  submitted_at timestamptz not null default now(),
  answers jsonb not null default '{}',
  score numeric(8,2) not null default 0,
  max_score numeric(8,2) not null default 0,
  is_late boolean not null default false,
  is_practice boolean not null default false
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, lesson_id);
create index quiz_attempts_lesson_idx on public.quiz_attempts (lesson_id);

create table public.exam_submissions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  student_name text not null default '',
  client_id uuid not null unique,
  status public.submission_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  is_late boolean not null default false,
  score numeric(6,2),
  teacher_note text not null default '' check (char_length(teacher_note) <= 4000),
  voice_note_path text,
  review_started_at timestamptz,
  graded_by uuid references public.profiles (id) on delete set null,
  graded_at timestamptz,
  unique (lesson_id, user_id)
);
create index exam_submissions_status_idx on public.exam_submissions (lesson_id, status);

create table public.submission_pages (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.exam_submissions (id) on delete cascade,
  path text not null,
  order_index int not null default 0,
  width int not null default 0,
  height int not null default 0,
  annotations jsonb not null default '[]'
);
create index submission_pages_sub_idx on public.submission_pages (submission_id, order_index);

create table public.assessment_exemptions (
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (lesson_id, user_id)
);

-- ───────────────────────── helpers ─────────────────────────
create or replace function private.assessment_done(p_lesson uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.quiz_attempts a where a.lesson_id = p_lesson and a.user_id = p_user and not a.is_practice)
      or exists (select 1 from public.exam_submissions s where s.lesson_id = p_lesson and s.user_id = p_user and s.status <> 'returned');
$$;

-- exempt | done | late | soon | closed | open | none (no deadline)
create or replace function private.deadline_state(p_lesson uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when l.id is null or l.type not in ('qcm', 'paper_exam') then 'none'
    when exists (select 1 from public.assessment_exemptions e where e.lesson_id = l.id and e.user_id = p_user) then 'exempt'
    when private.assessment_done(l.id, p_user) then 'done'
    when l.due_at is not null and now() > l.due_at then 'late'
    when l.is_closed then 'closed'
    when l.due_at is not null and l.due_at - now() < interval '48 hours' then 'soon'
    when l.due_at is null then 'none'
    else 'open' end
  from (select p_lesson as id) x left join public.lessons l on l.id = x.id;
$$;

create or replace function private.user_display_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p.full_name, ''), 'تلميذ') from public.profiles p where p.id = p_user;
$$;

-- ───────────────────────── RLS ─────────────────────────
alter table public.quiz_questions enable row level security;
alter table public.quiz_options enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.exam_submissions enable row level security;
alter table public.submission_pages enable row level security;
alter table public.assessment_exemptions enable row level security;

-- Students never read questions/options tables directly; quiz_start() serves them without answers.
create policy questions_staff on public.quiz_questions for all to authenticated
  using (private.can_manage_lesson(lesson_id)) with check (private.can_manage_lesson(lesson_id));
create policy options_staff on public.quiz_options for all to authenticated
  using (private.can_manage_lesson((select q.lesson_id from public.quiz_questions q where q.id = question_id)))
  with check (private.can_manage_lesson((select q.lesson_id from public.quiz_questions q where q.id = question_id)));

create policy attempts_select on public.quiz_attempts for select to authenticated
  using (user_id = auth.uid() or private.can_manage_lesson(lesson_id));

create policy submissions_select on public.exam_submissions for select to authenticated
  using (user_id = auth.uid() or private.can_manage_lesson(lesson_id));
create policy pages_select on public.submission_pages for select to authenticated
  using (exists (select 1 from public.exam_submissions s where s.id = submission_id
                 and (s.user_id = auth.uid() or private.can_manage_lesson(s.lesson_id))));

create policy exemptions_select on public.assessment_exemptions for select to authenticated
  using (user_id = auth.uid() or private.can_manage_lesson(lesson_id));

-- ───────────────────────── QCM API ─────────────────────────
create or replace function public.quiz_start(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  l public.lessons;
begin
  select * into l from public.lessons where id = p_lesson and deleted_at is null;
  if not found or l.type <> 'qcm' then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not private.can_access_lesson_content(p_lesson) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'lesson', jsonb_build_object('id', l.id, 'title', l.title, 'description', l.description, 'due_at', l.due_at,
                                 'is_closed', l.is_closed, 'allow_late', l.allow_late, 'practice_offline', l.practice_offline),
    'server_now', now(),
    'state', private.deadline_state(l.id, v_uid),
    'attempts', (select count(*) from public.quiz_attempts a where a.lesson_id = l.id and a.user_id = v_uid),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'prompt', q.prompt, 'image_path', q.image_path, 'multi_correct', q.multi_correct, 'points', q.points,
        'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'image_path', o.image_path)
                                              order by o.order_index, o.id)
                             from public.quiz_options o where o.question_id = q.id), '[]'::jsonb))
        order by q.order_index, q.created_at)
      from public.quiz_questions q where q.lesson_id = l.id), '[]'::jsonb));
end $$;

-- Grades on the server. answers = {"<question_id>": ["<option_id>", ...]}. Idempotent on p_client_id.
create or replace function public.quiz_submit(p_lesson uuid, p_answers jsonb, p_client_id uuid, p_started_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  l public.lessons;
  v_existing public.quiz_attempts;
  v_score numeric := 0;
  v_max numeric := 0;
  v_results jsonb := '[]';
  q record;
  v_correct uuid[];
  v_chosen uuid[];
  v_good int; v_bad int; v_q_score numeric;
  v_late boolean;
  v_practice boolean;
  v_attempt public.quiz_attempts;
begin
  select * into v_existing from public.quiz_attempts where client_id = p_client_id;
  if found then
    if v_existing.user_id <> v_uid then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
    p_answers := v_existing.answers;
  end if;

  select * into l from public.lessons where id = p_lesson and deleted_at is null;
  if not found or l.type <> 'qcm' then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not private.can_access_lesson_content(p_lesson) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;

  v_late := l.due_at is not null and now() > l.due_at;
  v_practice := exists (select 1 from public.quiz_attempts a where a.lesson_id = l.id and a.user_id = v_uid and not a.is_practice
                        and a.client_id <> p_client_id);
  if v_existing.id is null and not v_practice then
    if l.is_closed then raise exception 'ASSESSMENT_CLOSED' using errcode = '42501'; end if;
    if v_late and not l.allow_late then raise exception 'DEADLINE_PASSED' using errcode = '42501'; end if;
  end if;

  for q in select * from public.quiz_questions where lesson_id = l.id order by order_index, created_at loop
    select coalesce(array_agg(o.id), '{}') into v_correct from public.quiz_options o where o.question_id = q.id and o.is_correct;
    select coalesce(array_agg(distinct x::uuid), '{}') into v_chosen
      from jsonb_array_elements_text(coalesce(p_answers -> q.id::text, '[]'::jsonb)) as x
      where exists (select 1 from public.quiz_options o where o.question_id = q.id and o.id::text = x);
    v_good := (select count(*) from unnest(v_chosen) c where c = any (v_correct));
    v_bad := coalesce(array_length(v_chosen, 1), 0) - v_good;
    if q.multi_correct then
      v_q_score := case when coalesce(array_length(v_correct, 1), 0) = 0 then 0
                        else q.points * greatest(0, (v_good - v_bad)::numeric / array_length(v_correct, 1)) end;
    else
      v_q_score := case when v_good = 1 and v_bad = 0 then q.points else 0 end;
    end if;
    v_score := v_score + v_q_score;
    v_max := v_max + q.points;
    v_results := v_results || jsonb_build_object(
      'question_id', q.id, 'chosen', to_jsonb(v_chosen), 'correct', to_jsonb(v_correct),
      'score', round(v_q_score, 2), 'points', q.points,
      'is_correct', v_q_score = q.points, 'explanation', q.explanation);
  end loop;

  if v_existing.id is null then
    insert into public.quiz_attempts (lesson_id, user_id, client_id, started_at, answers, score, max_score, is_late, is_practice)
    values (l.id, v_uid, p_client_id, p_started_at, coalesce(p_answers, '{}'), round(v_score, 2), v_max, v_late, v_practice)
    returning * into v_attempt;
  else
    v_attempt := v_existing;
  end if;

  return jsonb_build_object('attempt_id', v_attempt.id, 'score', v_attempt.score, 'max_score', v_attempt.max_score,
    'is_late', v_attempt.is_late, 'is_practice', v_attempt.is_practice, 'results', v_results);
end $$;

-- Answer key for offline practice; only when the teacher allowed it.
create or replace function public.quiz_practice_key(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.lessons;
begin
  perform private.require_signed_in();
  select * into l from public.lessons where id = p_lesson;
  if not found or l.type <> 'qcm' or not l.practice_offline then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if not private.can_access_lesson_content(p_lesson) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(q.id, jsonb_build_object(
      'correct', (select coalesce(jsonb_agg(o.id), '[]') from public.quiz_options o where o.question_id = q.id and o.is_correct),
      'explanation', q.explanation, 'points', q.points, 'multi_correct', q.multi_correct))
    from public.quiz_questions q where q.lesson_id = p_lesson), '{}'::jsonb);
end $$;

-- Teacher: save a whole quiz (questions + options) atomically. questions = [{id?, prompt, image_path, multi_correct, explanation, points, options:[{label,image_path,is_correct}]}]
create or replace function public.quiz_save(p_lesson uuid, p_questions jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q jsonb; o jsonb; v_qid uuid; i int := 0; j int;
begin
  perform private.require_staff();
  if not private.can_manage_lesson(p_lesson) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if exists (select 1 from public.quiz_attempts a where a.lesson_id = p_lesson and not a.is_practice) then
    -- keep history consistent: only allow edits of text, not structure, once graded attempts exist
    for q in select * from jsonb_array_elements(p_questions) loop
      update public.quiz_questions set prompt = q ->> 'prompt', explanation = coalesce(q ->> 'explanation', ''),
        image_path = q ->> 'image_path'
      where id = (q ->> 'id')::uuid and lesson_id = p_lesson;
    end loop;
    return jsonb_build_object('ok', true, 'structure_locked', true);
  end if;
  delete from public.quiz_questions where lesson_id = p_lesson;
  for q in select * from jsonb_array_elements(p_questions) loop
    if jsonb_array_length(coalesce(q -> 'options', '[]')) < 2 then raise exception 'QUESTION_NEEDS_2_OPTIONS' using errcode = '22023'; end if;
    if not exists (select 1 from jsonb_array_elements(q -> 'options') x where (x ->> 'is_correct')::boolean) then
      raise exception 'QUESTION_NEEDS_CORRECT_OPTION' using errcode = '22023';
    end if;
    insert into public.quiz_questions (lesson_id, prompt, image_path, multi_correct, explanation, points, order_index)
    values (p_lesson, q ->> 'prompt', nullif(q ->> 'image_path', ''), coalesce((q ->> 'multi_correct')::boolean, false),
            coalesce(q ->> 'explanation', ''), coalesce((q ->> 'points')::numeric, 1), i)
    returning id into v_qid;
    j := 0;
    for o in select * from jsonb_array_elements(q -> 'options') loop
      insert into public.quiz_options (question_id, label, image_path, is_correct, order_index)
      values (v_qid, coalesce(o ->> 'label', ''), nullif(o ->> 'image_path', ''), coalesce((o ->> 'is_correct')::boolean, false), j);
      j := j + 1;
    end loop;
    i := i + 1;
  end loop;
  return jsonb_build_object('ok', true, 'questions', i);
end $$;

-- ───────────────────────── paper exams ─────────────────────────
-- pages = [{path, width, height}], each path must be inside submissions/<uid>/
create or replace function public.exam_submit(p_lesson uuid, p_pages jsonb, p_client_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_signed_in();
  l public.lessons;
  v_sub public.exam_submissions;
  p jsonb; i int := 0;
  v_teacher uuid;
begin
  select * into v_sub from public.exam_submissions where client_id = p_client_id;
  if found then
    if v_sub.user_id <> v_uid then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
    return jsonb_build_object('ok', true, 'submission_id', v_sub.id, 'duplicate', true);
  end if;

  select * into l from public.lessons where id = p_lesson and deleted_at is null;
  if not found or l.type <> 'paper_exam' then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if not private.can_access_lesson_content(p_lesson) then raise exception 'SUBSCRIPTION_REQUIRED' using errcode = '42501'; end if;
  if l.is_closed then raise exception 'ASSESSMENT_CLOSED' using errcode = '42501'; end if;
  if l.due_at is not null and now() > l.due_at and not l.allow_late then raise exception 'DEADLINE_PASSED' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p_pages, '[]')) = 0 or jsonb_array_length(p_pages) > 30 then
    raise exception 'INVALID_PAGES' using errcode = '22023';
  end if;
  for p in select * from jsonb_array_elements(p_pages) loop
    if (p ->> 'path') is null or split_part(p ->> 'path', '/', 1) <> v_uid::text then
      raise exception 'INVALID_PAGE_PATH' using errcode = '22023';
    end if;
  end loop;

  select * into v_sub from public.exam_submissions where lesson_id = p_lesson and user_id = v_uid;
  if found then
    if v_sub.status <> 'returned' then raise exception 'ALREADY_SUBMITTED' using errcode = '23505'; end if;
    update public.exam_submissions set status = 'submitted', submitted_at = now(), client_id = p_client_id,
      is_late = l.due_at is not null and now() > l.due_at, score = null, graded_at = null, graded_by = null,
      review_started_at = null
    where id = v_sub.id returning * into v_sub;
    delete from public.submission_pages where submission_id = v_sub.id;
  else
    insert into public.exam_submissions (lesson_id, user_id, student_name, client_id, is_late)
    values (p_lesson, v_uid, private.user_display_name(v_uid), p_client_id, l.due_at is not null and now() > l.due_at)
    returning * into v_sub;
  end if;

  for p in select * from jsonb_array_elements(p_pages) loop
    insert into public.submission_pages (submission_id, path, order_index, width, height)
    values (v_sub.id, p ->> 'path', i, coalesce((p ->> 'width')::int, 0), coalesce((p ->> 'height')::int, 0));
    i := i + 1;
  end loop;

  select s.teacher_id into v_teacher from public.teacher_spaces s where s.id = l.space_id;
  perform private.notify(v_teacher, 'test', 'تسليم جديد: ' || l.title, private.user_display_name(v_uid),
    jsonb_build_object('submission_id', v_sub.id, 'route', '/teacher/grading/' || v_sub.id));
  return jsonb_build_object('ok', true, 'submission_id', v_sub.id, 'is_late', v_sub.is_late);
end $$;

create or replace function public.exam_start_review(p_submission uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sub public.exam_submissions;
begin
  perform private.require_staff();
  select * into v_sub from public.exam_submissions where id = p_submission;
  if not found or not private.can_manage_lesson(v_sub.lesson_id) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if v_sub.status = 'submitted' then
    update public.exam_submissions set status = 'in_review', review_started_at = now() where id = p_submission;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- pages = [{id, annotations}] ; p_return = true sends it back to the student for resubmission.
create or replace function public.exam_grade(p_submission uuid, p_score numeric, p_note text, p_voice_path text, p_pages jsonb, p_return boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sub public.exam_submissions; l public.lessons; p jsonb;
begin
  perform private.require_staff();
  select * into v_sub from public.exam_submissions where id = p_submission;
  if not found or not private.can_manage_lesson(v_sub.lesson_id) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into l from public.lessons where id = v_sub.lesson_id;
  if not p_return and (p_score is null or p_score < 0 or p_score > l.max_score) then
    raise exception 'INVALID_SCORE' using errcode = '22023';
  end if;
  for p in select * from jsonb_array_elements(coalesce(p_pages, '[]')) loop
    update public.submission_pages set annotations = coalesce(p -> 'annotations', '[]')
    where id = (p ->> 'id')::uuid and submission_id = p_submission;
  end loop;
  update public.exam_submissions set
    status = case when p_return then 'returned'::public.submission_status else 'graded'::public.submission_status end,
    score = case when p_return then null else round(p_score, 2) end,
    teacher_note = coalesce(left(p_note, 4000), ''),
    voice_note_path = nullif(p_voice_path, ''),
    graded_by = auth.uid(), graded_at = now(),
    review_started_at = coalesce(review_started_at, now())
  where id = p_submission;
  perform private.notify(v_sub.user_id, 'grade',
    case when p_return then 'أعيد امتحانك للتصحيح' else 'تم تصحيح امتحانك' end,
    l.title || case when p_return then '' else ' — ' || round(p_score, 2) || '/' || l.max_score end,
    jsonb_build_object('lesson_id', l.id, 'route', '/lessons/' || l.id));
  perform private.audit('exam.grade', 'exam_submissions', p_submission::text, jsonb_build_object('score', p_score, 'returned', p_return));
  return jsonb_build_object('ok', true);
end $$;

-- ───────────────────────── deadlines ─────────────────────────
create or replace function public.exempt_student(p_lesson uuid, p_user uuid, p_reason text, p_remove boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_manage_lesson(p_lesson) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_remove then
    delete from public.assessment_exemptions where lesson_id = p_lesson and user_id = p_user;
  else
    insert into public.assessment_exemptions (lesson_id, user_id, reason) values (p_lesson, p_user, coalesce(p_reason, ''))
    on conflict (lesson_id, user_id) do update set reason = excluded.reason;
  end if;
  perform private.audit(case when p_remove then 'exemption.remove' else 'exemption.add' end, 'lessons', p_lesson::text,
    jsonb_build_object('user_id', p_user, 'reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.close_assessment(p_lesson uuid, p_closed boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not private.can_manage_lesson(p_lesson) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.lessons set is_closed = p_closed where id = p_lesson and type in ('qcm', 'paper_exam');
  perform private.audit(case when p_closed then 'assessment.close' else 'assessment.reopen' end, 'lessons', p_lesson::text);
  return jsonb_build_object('ok', true);
end $$;

-- Pending assessments for the current student (followed subjects, or all if none followed).
create or replace function public.my_deadlines() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_signed_in();
begin
  return coalesce((
    select jsonb_agg(x order by x.due_at nulls last) from (
      select l.id, l.title, l.type, l.due_at, l.is_closed, l.allow_late, l.subject_id,
             sub.name_ar as subject_name, private.deadline_state(l.id, v_uid) as state
      from public.lessons l
      join public.subjects sub on sub.id = l.subject_id
      where l.type in ('qcm', 'paper_exam') and l.due_at is not null and private.lesson_visible(l.id)
        and (not exists (select 1 from public.subject_follows f where f.user_id = v_uid)
             or exists (select 1 from public.subject_follows f where f.user_id = v_uid and f.subject_id = l.subject_id))
    ) x where x.state in ('open', 'soon', 'late')), '[]'::jsonb);
end $$;

-- Late students: subscribed followers of the subject who have not done a past-due assessment.
create or replace function public.late_students(p_subject uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', f.user_id, 'student_name', private.user_display_name(f.user_id),
      'lesson_id', l.id, 'lesson_title', l.title, 'lesson_type', l.type, 'subject_id', l.subject_id,
      'subject_name', sub.name_ar, 'due_at', l.due_at,
      'hours_late', round(extract(epoch from now() - l.due_at) / 3600))
      order by l.due_at)
    from public.lessons l
    join public.subjects sub on sub.id = l.subject_id
    join public.subject_follows f on f.subject_id = l.subject_id
    where l.type in ('qcm', 'paper_exam') and l.due_at < now() and l.deleted_at is null and l.is_published
      and (p_subject is null or l.subject_id = p_subject)
      and private.can_manage_lesson(l.id)
      and private.has_active_subscription(f.user_id)
      and private.deadline_state(l.id, f.user_id) = 'late'), '[]'::jsonb);
end $$;

-- Grading queue for the current teacher (admin: all).
create or replace function public.grading_queue(p_status text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'lesson_id', s.lesson_id, 'lesson_title', l.title, 'subject_name', sub.name_ar,
      'student_name', s.student_name, 'status', s.status, 'submitted_at', s.submitted_at, 'is_late', s.is_late,
      'score', s.score, 'max_score', l.max_score, 'pages', (select count(*) from public.submission_pages p where p.submission_id = s.id))
      order by s.submitted_at)
    from public.exam_submissions s
    join public.lessons l on l.id = s.lesson_id
    join public.subjects sub on sub.id = l.subject_id
    where private.can_manage_lesson(s.lesson_id)
      and (p_status is null or s.status::text = p_status)), '[]'::jsonb);
end $$;

create or replace function public.submission_detail(p_submission uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sub public.exam_submissions; l public.lessons;
begin
  perform private.require_signed_in();
  select * into v_sub from public.exam_submissions where id = p_submission;
  if not found or (v_sub.user_id <> auth.uid() and not private.can_manage_lesson(v_sub.lesson_id)) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into l from public.lessons where id = v_sub.lesson_id;
  return jsonb_build_object(
    'submission', to_jsonb(v_sub),
    'lesson', jsonb_build_object('id', l.id, 'title', l.title, 'max_score', l.max_score, 'due_at', l.due_at),
    'pages', coalesce((select jsonb_agg(to_jsonb(p) order by p.order_index) from public.submission_pages p where p.submission_id = v_sub.id), '[]'));
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema private to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
