-- ClipLearning MVP - operator-managed curriculum tables.
-- General app users may read published data only; they must not mutate these tables.

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) > 0),
  description text,
  thumbnail_url text,
  category text,
  sort_order integer not null check (sort_order >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sort_order)
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id),
  title text not null check (char_length(title) > 0),
  description text,
  sort_order integer not null check (sort_order >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, sort_order)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id),
  title text not null check (char_length(title) > 0),
  description text,
  sort_order integer not null check (sort_order >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, sort_order)
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id),
  title text not null check (char_length(title) > 0),
  summary text,
  stream_uid text not null unique,
  playback_url text,
  duration_seconds integer not null check (duration_seconds > 0),
  sort_order integer not null check (sort_order >= 0),
  is_required boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, sort_order)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id),
  question_text text not null check (char_length(question_text) > 0),
  explanation text,
  sort_order integer not null check (sort_order >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, sort_order)
);

create table if not exists public.question_choices (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id),
  choice_text text not null check (char_length(choice_text) > 0),
  is_correct boolean not null default false,
  explanation text not null check (char_length(explanation) > 0),
  sort_order integer not null check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (question_id, sort_order),
  unique (id, question_id)
);

create unique index if not exists question_choices_one_correct_per_question
on public.question_choices(question_id)
where is_correct;

create index if not exists courses_published_sort_idx
on public.courses(is_published, sort_order, id);

create index if not exists units_course_published_sort_idx
on public.units(course_id, is_published, sort_order, id);

create index if not exists lessons_unit_published_sort_idx
on public.lessons(unit_id, is_published, sort_order, id);

create index if not exists videos_lesson_published_sort_idx
on public.videos(lesson_id, is_published, sort_order, id);

create index if not exists questions_lesson_published_sort_idx
on public.questions(lesson_id, is_published, sort_order, id);

create index if not exists question_choices_question_sort_idx
on public.question_choices(question_id, sort_order, id);

drop trigger if exists courses_set_updated_at on public.courses;

create trigger courses_set_updated_at
before update on public.courses
for each row
execute function public.set_updated_at();

drop trigger if exists units_set_updated_at on public.units;

create trigger units_set_updated_at
before update on public.units
for each row
execute function public.set_updated_at();

drop trigger if exists lessons_set_updated_at on public.lessons;

create trigger lessons_set_updated_at
before update on public.lessons
for each row
execute function public.set_updated_at();

drop trigger if exists videos_set_updated_at on public.videos;

create trigger videos_set_updated_at
before update on public.videos
for each row
execute function public.set_updated_at();

drop trigger if exists questions_set_updated_at on public.questions;

create trigger questions_set_updated_at
before update on public.questions
for each row
execute function public.set_updated_at();

drop trigger if exists question_choices_set_updated_at on public.question_choices;

create trigger question_choices_set_updated_at
before update on public.question_choices
for each row
execute function public.set_updated_at();
