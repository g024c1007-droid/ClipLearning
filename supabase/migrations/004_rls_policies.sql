-- ClipLearning MVP - RLS and direct grants.
-- Public schema objects are still protected by RLS and column grants.

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.units enable row level security;
alter table public.lessons enable row level security;
alter table public.videos enable row level security;
alter table public.questions enable row level security;
alter table public.question_choices enable row level security;
alter table public.video_progress enable row level security;
alter table public.question_attempts enable row level security;
alter table public.question_answers enable row level security;
alter table public.lesson_progress enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.courses from anon, authenticated;
revoke all on public.units from anon, authenticated;
revoke all on public.lessons from anon, authenticated;
revoke all on public.videos from anon, authenticated;
revoke all on public.questions from anon, authenticated;
revoke all on public.question_choices from anon, authenticated;
revoke all on public.video_progress from anon, authenticated;
revoke all on public.question_attempts from anon, authenticated;
revoke all on public.question_answers from anon, authenticated;
revoke all on public.lesson_progress from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, timezone) on public.profiles to authenticated;
grant select on public.courses to authenticated;
grant select on public.units to authenticated;
grant select on public.lessons to authenticated;
grant select on public.videos to authenticated;

-- Do not grant sensitive columns for direct reads before scoring.
grant select (id, lesson_id, question_text, sort_order, is_published, created_at, updated_at)
on public.questions to authenticated;
grant select (id, question_id, choice_text, sort_order, created_at, updated_at)
on public.question_choices to authenticated;

grant select on public.video_progress to authenticated;
grant select on public.question_attempts to authenticated;
grant select on public.question_answers to authenticated;
grant select on public.lesson_progress to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists courses_select_published on public.courses;
create policy courses_select_published
on public.courses
for select
to authenticated
using (is_published);

drop policy if exists units_select_published on public.units;
create policy units_select_published
on public.units
for select
to authenticated
using (
  is_published
  and exists (
    select 1 from public.courses c
    where c.id = units.course_id
      and c.is_published
  )
);

drop policy if exists lessons_select_published on public.lessons;
create policy lessons_select_published
on public.lessons
for select
to authenticated
using (
  is_published
  and exists (
    select 1
    from public.units u
    join public.courses c on c.id = u.course_id
    where u.id = lessons.unit_id
      and u.is_published
      and c.is_published
  )
);

drop policy if exists videos_select_published on public.videos;
create policy videos_select_published
on public.videos
for select
to authenticated
using (
  is_published
  and exists (
    select 1
    from public.lessons l
    join public.units u on u.id = l.unit_id
    join public.courses c on c.id = u.course_id
    where l.id = videos.lesson_id
      and l.is_published
      and u.is_published
      and c.is_published
  )
);

drop policy if exists questions_select_published on public.questions;
create policy questions_select_published
on public.questions
for select
to authenticated
using (
  is_published
  and exists (
    select 1
    from public.lessons l
    join public.units u on u.id = l.unit_id
    join public.courses c on c.id = u.course_id
    where l.id = questions.lesson_id
      and l.is_published
      and u.is_published
      and c.is_published
  )
);

drop policy if exists question_choices_select_for_published_questions on public.question_choices;
create policy question_choices_select_for_published_questions
on public.question_choices
for select
to authenticated
using (
  exists (
    select 1
    from public.questions q
    join public.lessons l on l.id = q.lesson_id
    join public.units u on u.id = l.unit_id
    join public.courses c on c.id = u.course_id
    where q.id = question_choices.question_id
      and q.is_published
      and l.is_published
      and u.is_published
      and c.is_published
  )
);

drop policy if exists video_progress_select_own on public.video_progress;
create policy video_progress_select_own
on public.video_progress
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists video_progress_insert_own on public.video_progress;
drop policy if exists video_progress_update_own on public.video_progress;

drop policy if exists question_attempts_select_own on public.question_attempts;
create policy question_attempts_select_own
on public.question_attempts
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists question_answers_select_own on public.question_answers;
create policy question_answers_select_own
on public.question_answers
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists lesson_progress_select_own on public.lesson_progress;
create policy lesson_progress_select_own
on public.lesson_progress
for select
to authenticated
using (auth.uid() = user_id);
