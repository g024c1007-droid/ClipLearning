-- ClipLearning MVP - security-definer RPCs.
-- These functions avoid answer leakage and centralize progress rules.

create or replace function public.is_published_lesson(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lessons l
    join public.units u on u.id = l.unit_id
    join public.courses c on c.id = u.course_id
    where l.id = p_lesson_id
      and l.is_published
      and u.is_published
      and c.is_published
  );
$$;

create or replace function public.validate_curriculum_data()
returns table (
  issue_code text,
  object_type text,
  object_id uuid,
  message text
)
language sql
stable
security definer
set search_path = public
as $$
  select 'VIDEO_DURATION_OUTSIDE_GUIDELINE', 'videos', v.id,
         'duration_seconds is outside the 60-90 second guideline'
  from public.videos v
  where v.duration_seconds not between 60 and 90

  union all

  select 'QUESTION_CHOICES_TOO_FEW', 'questions', q.id,
         'published question has fewer than 2 choices'
  from public.questions q
  left join public.question_choices qc on qc.question_id = q.id
  where q.is_published
  group by q.id
  having count(qc.id) < 2

  union all

  select 'QUESTION_CORRECT_CHOICE_COUNT_INVALID', 'questions', q.id,
         'published question must have exactly 1 correct choice'
  from public.questions q
  left join public.question_choices qc on qc.question_id = q.id
  where q.is_published
  group by q.id
  having count(qc.id) filter (where qc.is_correct) <> 1

  union all

  select 'CHOICE_EXPLANATION_MISSING', 'question_choices', qc.id,
         'each choice must have its own explanation'
  from public.question_choices qc
  where btrim(qc.explanation) = ''

  union all

  select 'PUBLISHED_LESSON_WITHOUT_VIDEO', 'lessons', l.id,
         'published lesson must have at least 1 published video'
  from public.lessons l
  where l.is_published
    and not exists (
      select 1 from public.videos v
      where v.lesson_id = l.id and v.is_published
    )

  union all

  select 'PUBLISHED_LESSON_WITHOUT_REQUIRED_VIDEO', 'lessons', l.id,
         'published lesson must have at least 1 published required video'
  from public.lessons l
  where l.is_published
    and not exists (
      select 1 from public.videos v
      where v.lesson_id = l.id
        and v.is_published
        and v.is_required
    )

  union all

  select 'PUBLISHED_LESSON_WITHOUT_QUESTION', 'lessons', l.id,
         'published lesson must have at least 1 published question'
  from public.lessons l
  where l.is_published
    and not exists (
      select 1 from public.questions q
      where q.lesson_id = l.id and q.is_published
    );
$$;

create or replace function public.get_answer_attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.question_attempts%rowtype;
  v_result jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  select *
  into v_attempt
  from public.question_attempts
  where id = p_attempt_id
    and user_id = v_user_id;

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'SESSION_NOT_FOUND');
  end if;

  select jsonb_build_object(
    'ok', true,
    'attempt_id', v_attempt.id,
    'lesson_id', v_attempt.lesson_id,
    'attempt_no', v_attempt.attempt_no,
    'is_first_attempt', v_attempt.is_first_attempt,
    'total_questions', v_attempt.total_questions,
    'correct_count', v_attempt.correct_count,
    'submitted_at', v_attempt.submitted_at,
    'questions', coalesce(jsonb_agg(
      jsonb_build_object(
        'question_id', q.id,
        'question_text', q.question_text,
        'sort_order', q.sort_order,
        'selected_choice_id', qa.selected_choice_id,
        'is_correct', qa.is_correct,
        'correct_choice_id', correct_choice.id,
        'choices', (
          select jsonb_agg(
            jsonb_build_object(
              'choice_id', qc.id,
              'choice_text', qc.choice_text,
              'is_correct', qc.is_correct,
              'explanation', qc.explanation,
              'sort_order', qc.sort_order
            )
            order by qc.sort_order, qc.id
          )
          from public.question_choices qc
          where qc.question_id = q.id
        )
      )
      order by q.sort_order, q.id
    ), '[]'::jsonb)
  )
  into v_result
  from public.question_answers qa
  join public.questions q on q.id = qa.question_id
  join public.question_choices correct_choice
    on correct_choice.question_id = q.id
   and correct_choice.is_correct
  where qa.attempt_id = v_attempt.id;

  return v_result;
end;
$$;

create or replace function public.get_public_question_set(p_lesson_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_required_count integer;
  v_viewed_count integer;
  v_missing_video_id uuid;
  v_invalid_count integer;
  v_questions jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if not public.is_published_lesson(p_lesson_id) then
    return jsonb_build_object('ok', false, 'error_code', 'LESSON_NOT_FOUND');
  end if;

  select count(*)
  into v_required_count
  from public.videos
  where lesson_id = p_lesson_id
    and is_published
    and is_required;

  select count(*)
  into v_viewed_count
  from public.videos v
  join public.video_progress vp
    on vp.video_id = v.id
   and vp.user_id = v_user_id
   and vp.is_viewed
  where v.lesson_id = p_lesson_id
    and v.is_published
    and v.is_required;

  if v_required_count = 0 then
    return jsonb_build_object('ok', false, 'error_code', 'QUESTION_DATA_INVALID');
  end if;

  if v_viewed_count < v_required_count then
    select v.id
    into v_missing_video_id
    from public.videos v
    left join public.video_progress vp
      on vp.video_id = v.id
     and vp.user_id = v_user_id
     and vp.is_viewed
    where v.lesson_id = p_lesson_id
      and v.is_published
      and v.is_required
      and vp.video_id is null
    order by v.sort_order, v.id
    limit 1;

    return jsonb_build_object(
      'ok', true,
      'can_start', false,
      'missing_video_id', v_missing_video_id,
      'questions', '[]'::jsonb
    );
  end if;

  select count(*)
  into v_invalid_count
  from public.questions q
  where q.lesson_id = p_lesson_id
    and q.is_published
    and (
      (select count(*) from public.question_choices qc where qc.question_id = q.id) < 2
      or
      (select count(*) from public.question_choices qc where qc.question_id = q.id and qc.is_correct) <> 1
    );

  if v_invalid_count > 0 then
    return jsonb_build_object('ok', false, 'error_code', 'QUESTION_DATA_INVALID');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'question_id', q.id,
      'question_text', q.question_text,
      'sort_order', q.sort_order,
      'choices', (
        select jsonb_agg(
          jsonb_build_object(
            'choice_id', qc.id,
            'choice_text', qc.choice_text,
            'sort_order', qc.sort_order
          )
          order by qc.sort_order, qc.id
        )
        from public.question_choices qc
        where qc.question_id = q.id
      )
    )
    order by q.sort_order, q.id
  ), '[]'::jsonb)
  into v_questions
  from public.questions q
  where q.lesson_id = p_lesson_id
    and q.is_published;

  if jsonb_array_length(v_questions) = 0 then
    return jsonb_build_object('ok', false, 'error_code', 'QUESTION_DATA_INVALID');
  end if;

  return jsonb_build_object(
    'ok', true,
    'can_start', true,
    'missing_video_id', null,
    'question_count', jsonb_array_length(v_questions),
    'questions', v_questions
  );
end;
$$;

create or replace function public.save_video_progress(
  p_video_id uuid,
  p_position_seconds numeric,
  p_event_time timestamptz,
  p_mark_viewed boolean default false,
  p_play_started boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_lesson_id uuid;
  v_duration_seconds integer;
  v_event_time timestamptz;
  v_position_seconds numeric;
  v_mark_viewed boolean;
  v_play_started boolean;
  v_progress public.video_progress%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  select v.lesson_id, v.duration_seconds
  into v_lesson_id, v_duration_seconds
  from public.videos v
  where v.id = p_video_id
    and v.is_published
    and public.is_published_lesson(v.lesson_id);

  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'VIDEO_NOT_FOUND');
  end if;

  v_event_time := least(coalesce(p_event_time, now()), now());
  v_position_seconds := least(
    v_duration_seconds::numeric,
    greatest(0, coalesce(p_position_seconds, 0))
  );
  v_mark_viewed := coalesce(p_mark_viewed, false);
  v_play_started := coalesce(p_play_started, false);

  insert into public.video_progress (
    user_id,
    video_id,
    is_viewed,
    position_seconds,
    play_count,
    viewed_at,
    last_played_at,
    last_event_at
  )
  values (
    v_user_id,
    p_video_id,
    v_mark_viewed,
    v_position_seconds,
    case when v_play_started then 1 else 0 end,
    case when v_mark_viewed then v_event_time else null end,
    case when v_play_started then v_event_time else null end,
    v_event_time
  )
  on conflict (user_id, video_id) do update
  set
    is_viewed = public.video_progress.is_viewed or excluded.is_viewed,
    position_seconds = case
      when excluded.last_event_at >= public.video_progress.last_event_at
      then excluded.position_seconds
      else public.video_progress.position_seconds
    end,
    play_count = public.video_progress.play_count + excluded.play_count,
    viewed_at = coalesce(public.video_progress.viewed_at, excluded.viewed_at),
    last_played_at = case
      when excluded.last_played_at is null then public.video_progress.last_played_at
      when public.video_progress.last_played_at is null then excluded.last_played_at
      else greatest(public.video_progress.last_played_at, excluded.last_played_at)
    end,
    last_event_at = greatest(public.video_progress.last_event_at, excluded.last_event_at)
  returning *
  into v_progress;

  insert into public.lesson_progress (user_id, lesson_id, status, started_at)
  values (v_user_id, v_lesson_id, 'in_progress', now())
  on conflict (user_id, lesson_id) do update
  set
    status = case
      when public.lesson_progress.status = 'completed' then 'completed'
      else 'in_progress'
    end,
    started_at = coalesce(public.lesson_progress.started_at, excluded.started_at);

  return jsonb_build_object(
    'ok', true,
    'video_id', v_progress.video_id,
    'is_viewed', v_progress.is_viewed,
    'position_seconds', v_progress.position_seconds,
    'play_count', v_progress.play_count,
    'viewed_at', v_progress.viewed_at,
    'last_played_at', v_progress.last_played_at
  );
end;
$$;

create or replace function public.submit_question_set(
  p_lesson_id uuid,
  p_client_request_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_attempt_id uuid;
  v_existing_lesson_id uuid;
  v_question_count integer;
  v_answer_count integer;
  v_invalid_count integer;
  v_required_count integer;
  v_viewed_count integer;
  v_attempt_no integer;
  v_is_first_attempt boolean;
  v_attempt_id uuid;
  v_correct_count integer;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if p_client_request_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'CLIENT_REQUEST_ID_REQUIRED');
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('question_attempt_request:' || v_user_id::text || ':' || p_client_request_id::text, 0)
  );

  select id, lesson_id
  into v_existing_attempt_id, v_existing_lesson_id
  from public.question_attempts
  where user_id = v_user_id
    and client_request_id = p_client_request_id;

  if found then
    if v_existing_lesson_id is distinct from p_lesson_id then
      return jsonb_build_object(
        'ok', false,
        'error_code', 'IDEMPOTENCY_KEY_REUSED',
        'idempotent', false
      );
    end if;

    return public.get_answer_attempt_result(v_existing_attempt_id)
      || jsonb_build_object('idempotent', true);
  end if;

  if not public.is_published_lesson(p_lesson_id) then
    return jsonb_build_object('ok', false, 'error_code', 'LESSON_NOT_FOUND');
  end if;

  select count(*)
  into v_required_count
  from public.videos
  where lesson_id = p_lesson_id
    and is_published
    and is_required;

  select count(*)
  into v_viewed_count
  from public.videos v
  join public.video_progress vp
    on vp.video_id = v.id
   and vp.user_id = v_user_id
   and vp.is_viewed
  where v.lesson_id = p_lesson_id
    and v.is_published
    and v.is_required;

  if v_required_count = 0 or v_viewed_count < v_required_count then
    return jsonb_build_object('ok', false, 'error_code', 'VIDEO_NOT_COMPLETED');
  end if;

  select count(*)
  into v_question_count
  from public.questions
  where lesson_id = p_lesson_id
    and is_published;

  if v_question_count = 0 or coalesce(jsonb_typeof(p_answers), '') <> 'array' then
    return jsonb_build_object('ok', false, 'error_code', 'QUESTION_DATA_INVALID');
  end if;

  select count(*)
  into v_invalid_count
  from public.questions q
  where q.lesson_id = p_lesson_id
    and q.is_published
    and (
      (select count(*) from public.question_choices qc where qc.question_id = q.id) < 2
      or
      (select count(*) from public.question_choices qc where qc.question_id = q.id and qc.is_correct) <> 1
    );

  if v_invalid_count > 0 then
    return jsonb_build_object('ok', false, 'error_code', 'QUESTION_DATA_INVALID');
  end if;

  create temporary table tmp_submit_answers (
    question_id uuid not null,
    choice_id uuid not null
  ) on commit drop;

  insert into tmp_submit_answers (question_id, choice_id)
  select question_id, choice_id
  from jsonb_to_recordset(p_answers) as x(question_id uuid, choice_id uuid);

  select count(*)
  into v_answer_count
  from tmp_submit_answers;

  if v_answer_count <> v_question_count then
    return jsonb_build_object('ok', false, 'error_code', 'ANSWER_COUNT_MISMATCH');
  end if;

  select count(*)
  into v_invalid_count
  from (
    select question_id
    from tmp_submit_answers
    group by question_id
    having count(*) > 1
  ) duplicated;

  if v_invalid_count > 0 then
    return jsonb_build_object('ok', false, 'error_code', 'DUPLICATE_QUESTION');
  end if;

  select count(*)
  into v_invalid_count
  from tmp_submit_answers a
  left join public.questions q
    on q.id = a.question_id
   and q.lesson_id = p_lesson_id
   and q.is_published
  left join public.question_choices qc
    on qc.id = a.choice_id
   and qc.question_id = a.question_id
  where q.id is null
     or qc.id is null;

  if v_invalid_count > 0 then
    return jsonb_build_object('ok', false, 'error_code', 'ANSWER_INVALID');
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('question_attempt_lesson:' || v_user_id::text || ':' || p_lesson_id::text, 0)
  );

  select coalesce(max(attempt_no), 0) + 1
  into v_attempt_no
  from public.question_attempts
  where user_id = v_user_id
    and lesson_id = p_lesson_id;

  v_is_first_attempt := v_attempt_no = 1;

  select count(*)
  into v_correct_count
  from tmp_submit_answers a
  join public.question_choices qc on qc.id = a.choice_id
  where qc.is_correct;

  insert into public.question_attempts (
    user_id,
    lesson_id,
    client_request_id,
    attempt_no,
    is_first_attempt,
    total_questions,
    correct_count
  )
  values (
    v_user_id,
    p_lesson_id,
    p_client_request_id,
    v_attempt_no,
    v_is_first_attempt,
    v_question_count,
    v_correct_count
  )
  returning id
  into v_attempt_id;

  insert into public.question_answers (
    attempt_id,
    user_id,
    question_id,
    selected_choice_id,
    is_correct
  )
  select
    v_attempt_id,
    v_user_id,
    a.question_id,
    a.choice_id,
    qc.is_correct
  from tmp_submit_answers a
  join public.question_choices qc on qc.id = a.choice_id;

  if v_is_first_attempt then
    insert into public.lesson_progress (
      user_id,
      lesson_id,
      status,
      started_at,
      completed_at
    )
    values (
      v_user_id,
      p_lesson_id,
      'completed',
      now(),
      now()
    )
    on conflict (user_id, lesson_id) do update
    set
      status = 'completed',
      started_at = coalesce(public.lesson_progress.started_at, excluded.started_at),
      completed_at = coalesce(public.lesson_progress.completed_at, excluded.completed_at);
  end if;

  return public.get_answer_attempt_result(v_attempt_id)
    || jsonb_build_object('idempotent', false);
end;
$$;

create or replace function public.get_resume_target(p_course_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_lesson_record record;
  v_video_id uuid;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  for v_lesson_record in
    select c.id as course_id, l.id as lesson_id
    from public.courses c
    join public.units u on u.course_id = c.id
    join public.lessons l on l.unit_id = u.id
    left join public.lesson_progress lp
      on lp.lesson_id = l.id
     and lp.user_id = v_user_id
    where c.is_published
      and u.is_published
      and l.is_published
      and (p_course_id is null or c.id = p_course_id)
      and coalesce(lp.status, 'not_started') <> 'completed'
    order by c.sort_order, c.id, u.sort_order, u.id, l.sort_order, l.id
  loop
    select v.id
    into v_video_id
    from public.videos v
    left join public.video_progress vp
      on vp.video_id = v.id
     and vp.user_id = v_user_id
     and vp.is_viewed
    where v.lesson_id = v_lesson_record.lesson_id
      and v.is_published
      and v.is_required
      and vp.video_id is null
    order by v.sort_order, v.id
    limit 1;

    if v_video_id is not null then
      return jsonb_build_object(
        'ok', true,
        'target_type', 'video',
        'target_id', v_video_id,
        'lesson_id', v_lesson_record.lesson_id,
        'course_id', v_lesson_record.course_id
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'target_type', 'questions',
      'target_id', null,
      'lesson_id', v_lesson_record.lesson_id,
      'course_id', v_lesson_record.course_id
    );
  end loop;

  return jsonb_build_object('ok', true, 'target_type', 'completed');
end;
$$;

create or replace function public.get_course_progress(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if not exists (select 1 from public.courses where id = p_course_id and is_published) then
    return jsonb_build_object('ok', false, 'error_code', 'COURSE_NOT_FOUND');
  end if;

  with course_lessons as (
    select l.id
    from public.lessons l
    join public.units u on u.id = l.unit_id
    where u.course_id = p_course_id
      and u.is_published
      and l.is_published
  ),
  video_counts as (
    select
      count(v.id) as total_videos,
      count(vp.video_id) filter (where vp.is_viewed) as viewed_videos
    from public.videos v
    join course_lessons cl on cl.id = v.lesson_id
    left join public.video_progress vp
      on vp.video_id = v.id
     and vp.user_id = v_user_id
    where v.is_published
  ),
  question_counts as (
    select
      count(q.id) as total_questions,
      count(qa.question_id) as answered_questions,
      count(qa.question_id) filter (where qa.is_correct) as correct_answers
    from public.questions q
    join course_lessons cl on cl.id = q.lesson_id
    left join public.question_attempts att
      on att.lesson_id = cl.id
     and att.user_id = v_user_id
     and att.is_first_attempt
    left join public.question_answers qa
      on qa.attempt_id = att.id
     and qa.question_id = q.id
    where q.is_published
  ),
  lesson_counts as (
    select
      count(cl.id) as total_lessons,
      count(lp.lesson_id) filter (where lp.status = 'completed') as completed_lessons
    from course_lessons cl
    left join public.lesson_progress lp
      on lp.lesson_id = cl.id
     and lp.user_id = v_user_id
  )
  select jsonb_build_object(
    'ok', true,
    'course_id', p_course_id,
    'total_lessons', lc.total_lessons,
    'completed_lessons', lc.completed_lessons,
    'progress_rate', case when lc.total_lessons = 0 then null else round((lc.completed_lessons::numeric / lc.total_lessons::numeric) * 100, 1) end,
    'total_videos', vc.total_videos,
    'viewed_videos', vc.viewed_videos,
    'total_questions', qc.total_questions,
    'answered_questions', qc.answered_questions,
    'correct_answers', qc.correct_answers,
    'accuracy_rate', case when qc.answered_questions = 0 then null else round((qc.correct_answers::numeric / qc.answered_questions::numeric) * 100, 1) end
  )
  into v_result
  from video_counts vc, question_counts qc, lesson_counts lc;

  return v_result;
end;
$$;

create or replace function public.get_learning_home()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_courses jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'course_id', c.id,
      'title', c.title,
      'description', c.description,
      'thumbnail_url', c.thumbnail_url,
      'category', c.category,
      'sort_order', c.sort_order,
      'progress', public.get_course_progress(c.id)
    )
    order by c.sort_order, c.id
  ), '[]'::jsonb)
  into v_courses
  from public.courses c
  where c.is_published;

  return jsonb_build_object(
    'ok', true,
    'courses', v_courses,
    'resume_target', public.get_resume_target(null)
  );
end;
$$;

create or replace function public.get_course_curriculum(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error_code', 'AUTH_REQUIRED');
  end if;

  if not exists (select 1 from public.courses where id = p_course_id and is_published) then
    return jsonb_build_object('ok', false, 'error_code', 'COURSE_NOT_FOUND');
  end if;

  select jsonb_build_object(
    'ok', true,
    'course', jsonb_build_object(
      'course_id', c.id,
      'title', c.title,
      'description', c.description,
      'thumbnail_url', c.thumbnail_url,
      'category', c.category
    ),
    'units', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'unit_id', u.id,
          'title', u.title,
          'description', u.description,
          'sort_order', u.sort_order,
          'lessons', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'lesson_id', l.id,
                'title', l.title,
                'description', l.description,
                'sort_order', l.sort_order,
                'status', coalesce(lp.status, 'not_started'),
                'video_count', (
                  select count(*) from public.videos v
                  where v.lesson_id = l.id and v.is_published
                ),
                'viewed_video_count', (
                  select count(*)
                  from public.videos v
                  join public.video_progress vp
                    on vp.video_id = v.id
                   and vp.user_id = v_user_id
                   and vp.is_viewed
                  where v.lesson_id = l.id and v.is_published
                ),
                'videos', coalesce((
                  select jsonb_agg(
                    jsonb_build_object(
                      'video_id', v.id,
                      'title', v.title,
                      'summary', v.summary,
                      'playback_url', v.playback_url,
                      'duration_seconds', v.duration_seconds,
                      'sort_order', v.sort_order,
                      'is_required', v.is_required,
                      'is_viewed', coalesce(vp.is_viewed, false),
                      'position_seconds', coalesce(vp.position_seconds, 0),
                      'viewed_at', vp.viewed_at
                    )
                    order by v.sort_order, v.id
                  )
                  from public.videos v
                  left join public.video_progress vp
                    on vp.video_id = v.id
                   and vp.user_id = v_user_id
                  where v.lesson_id = l.id
                    and v.is_published
                ), '[]'::jsonb),
                'question_count', (
                  select count(*) from public.questions q
                  where q.lesson_id = l.id and q.is_published
                ),
                'has_first_attempt', exists (
                  select 1 from public.question_attempts qa
                  where qa.user_id = v_user_id
                    and qa.lesson_id = l.id
                    and qa.is_first_attempt
                )
              )
              order by l.sort_order, l.id
            )
            from public.lessons l
            left join public.lesson_progress lp
              on lp.lesson_id = l.id
             and lp.user_id = v_user_id
            where l.unit_id = u.id
              and l.is_published
          ), '[]'::jsonb)
        )
        order by u.sort_order, u.id
      )
      from public.units u
      where u.course_id = c.id
        and u.is_published
    ), '[]'::jsonb)
  )
  into v_result
  from public.courses c
  where c.id = p_course_id
    and c.is_published;

  return v_result;
end;
$$;

revoke execute on function public.is_published_lesson(uuid) from public, anon, authenticated;
revoke execute on function public.validate_curriculum_data() from public, anon, authenticated;
revoke execute on function public.get_answer_attempt_result(uuid) from public, anon, authenticated;
revoke execute on function public.get_public_question_set(uuid) from public, anon, authenticated;
revoke execute on function public.save_video_progress(uuid, numeric, timestamptz, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.submit_question_set(uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.get_resume_target(uuid) from public, anon, authenticated;
revoke execute on function public.get_course_progress(uuid) from public, anon, authenticated;
revoke execute on function public.get_learning_home() from public, anon, authenticated;
revoke execute on function public.get_course_curriculum(uuid) from public, anon, authenticated;

grant execute on function public.get_learning_home() to authenticated;
grant execute on function public.get_course_curriculum(uuid) to authenticated;
grant execute on function public.get_resume_target(uuid) to authenticated;
grant execute on function public.get_public_question_set(uuid) to authenticated;
grant execute on function public.submit_question_set(uuid, uuid, jsonb) to authenticated;
grant execute on function public.get_answer_attempt_result(uuid) to authenticated;
grant execute on function public.get_course_progress(uuid) to authenticated;
grant execute on function public.save_video_progress(uuid, numeric, timestamptz, boolean, boolean) to authenticated;
