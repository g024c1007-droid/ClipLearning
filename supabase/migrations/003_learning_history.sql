-- ClipLearning MVP - user progress and answer history.

create table if not exists public.video_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id),
  is_viewed boolean not null default false,
  position_seconds numeric not null default 0 check (position_seconds >= 0),
  play_count integer not null default 0 check (play_count >= 0),
  viewed_at timestamptz,
  last_played_at timestamptz,
  last_event_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id),
  client_request_id uuid not null,
  attempt_no integer not null check (attempt_no > 0),
  is_first_attempt boolean not null default false,
  status text not null default 'submitted' check (status = 'submitted'),
  total_questions integer not null check (total_questions > 0),
  correct_count integer not null check (correct_count >= 0),
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, client_request_id),
  unique (user_id, lesson_id, attempt_no),
  unique (id, user_id),
  check (correct_count <= total_questions)
);

create unique index if not exists question_attempts_one_first_attempt
on public.question_attempts(user_id, lesson_id)
where is_first_attempt;

create table if not exists public.question_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null,
  user_id uuid not null,
  question_id uuid not null references public.questions(id),
  selected_choice_id uuid not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id),
  foreign key (attempt_id, user_id)
    references public.question_attempts(id, user_id)
    on delete cascade,
  foreign key (selected_choice_id, question_id)
    references public.question_choices(id, question_id)
);

create table if not exists public.lesson_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id),
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id),
  check (
    (status <> 'completed' and completed_at is null)
    or
    (status = 'completed' and completed_at is not null)
  )
);

create index if not exists video_progress_user_viewed_idx
on public.video_progress(user_id, is_viewed);

create index if not exists video_progress_video_idx
on public.video_progress(video_id);

create index if not exists question_attempts_user_lesson_first_idx
on public.question_attempts(user_id, lesson_id, is_first_attempt);

create index if not exists question_answers_attempt_idx
on public.question_answers(attempt_id);

create index if not exists question_answers_user_question_idx
on public.question_answers(user_id, question_id);

create index if not exists lesson_progress_user_status_idx
on public.lesson_progress(user_id, status);

create index if not exists lesson_progress_lesson_status_idx
on public.lesson_progress(lesson_id, status);

create or replace function public.guard_video_progress_event_order()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.last_event_at < old.last_event_at then
    return old;
  end if;

  if new.is_viewed and new.viewed_at is null then
    if tg_op = 'UPDATE' then
      new.viewed_at = coalesce(old.viewed_at, now());
    else
      new.viewed_at = now();
    end if;
  end if;

  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists video_progress_guard_event_order on public.video_progress;

create trigger video_progress_guard_event_order
before insert or update on public.video_progress
for each row
execute function public.guard_video_progress_event_order();

drop trigger if exists lesson_progress_set_updated_at on public.lesson_progress;

create trigger lesson_progress_set_updated_at
before update on public.lesson_progress
for each row
execute function public.set_updated_at();

revoke execute on function public.guard_video_progress_event_order() from public, anon, authenticated;
