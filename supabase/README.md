# ClipLearning Supabase SQL

This directory contains the MVP database definition for ClipLearning.

Do not paste service role keys, database passwords, access tokens, or `.env` values into these files or into Supabase SQL Editor notes.

## Files

Run these files in order:

1. `migrations/001_extensions_profiles.sql`
   - Enables `pgcrypto`.
   - Creates shared `updated_at` helper.
   - Creates `profiles`.
   - Backfills `profiles` for existing `auth.users` rows.
   - Adds the ClipLearning-specific Auth trigger that creates one profile per new email/password user.

2. `migrations/002_curriculum_tables.sql`
   - Creates operator-managed curriculum tables: `courses`, `units`, `lessons`, `videos`, `questions`, `question_choices`.
   - Adds parent/child foreign keys, sort-order uniqueness, published flags, and choice-specific explanations.

3. `migrations/003_learning_history.sql`
   - Creates user data tables: `video_progress`, `question_attempts`, `question_answers`, `lesson_progress`.
   - Adds duplicate-submit protection through `UNIQUE(user_id, client_request_id)`.
   - Adds first-attempt and lesson-completion support.
   - Keeps `video_progress` writes behind `save_video_progress`; normal app users get direct `SELECT` only.

4. `migrations/004_rls_policies.sql`
   - Enables RLS.
   - Allows authenticated users to read published curriculum only.
   - Allows users to read their own personal data only.
   - Allows normal users to update only `profiles.display_name` and `profiles.timezone`.
   - Blocks general-user writes to curriculum and direct writes to answer tables.
   - Uses column grants so direct question reads do not expose answers or explanations before scoring.

5. `migrations/005_rpc_functions.sql`
   - Adds RPCs for home, curriculum, resume target, video progress, question retrieval, question submission, result retrieval, course progress, and curriculum validation.
   - Revokes default function execution from `PUBLIC`, `anon`, and `authenticated`, then grants only app-facing RPCs back to `authenticated`.
   - Leaves `validate_curriculum_data()` and internal helper functions executable by the SQL owner, not by app users.

6. `seed.sql`
   - Adds one development course, one unit, one lesson, two videos, two questions, and explanations for every choice.
   - The Cloudflare playback URLs are placeholders. Replace them with operator-managed public playback URLs before real video testing.

## Supabase SQL Editor Execution

1. Open the Supabase dashboard.
2. Select the ClipLearning project.
3. Open SQL Editor.
4. Create a new query.
5. Copy the full contents of `001_extensions_profiles.sql`.
6. Run it and confirm there are no errors.
7. Repeat the same process for `002` through `005`.
8. After all migrations succeed, run `seed.sql`.

Run each file separately. This makes it easier to identify the exact file if Supabase reports an error.

The migrations are written to tolerate re-running the same file: tables and indexes use `IF NOT EXISTS`, triggers are dropped by their ClipLearning-specific names before being recreated, and RLS policies are dropped before being recreated. The migrations do not drop tables or delete existing user data.

## Success Checks

After running all files, execute these read-only checks in SQL Editor:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles',
    'courses',
    'units',
    'lessons',
    'videos',
    'questions',
    'question_choices',
    'video_progress',
    'question_attempts',
    'question_answers',
    'lesson_progress'
  )
order by table_name;
```

Expected result: 11 rows.

Run the curriculum validator from SQL Editor as the project SQL owner, not from the app:

```sql
select * from public.validate_curriculum_data();
```

Expected result with the provided seed: no rows. This function is intentionally not granted to `authenticated`.

```sql
select
  (select count(*) from public.courses) as courses,
  (select count(*) from public.units) as units,
  (select count(*) from public.lessons) as lessons,
  (select count(*) from public.videos) as videos,
  (select count(*) from public.questions) as questions,
  (select count(*) from public.question_choices) as question_choices;
```

Expected result with the provided seed:

- `courses`: 1
- `units`: 1
- `lessons`: 1
- `videos`: 2
- `questions`: 2
- `question_choices`: 8

## RLS Manual Check

Use the app or Supabase API with a normal authenticated user:

- Published curriculum can be read.
- Direct reads of `questions.explanation`, `question_choices.is_correct`, and `question_choices.explanation` are denied.
- A user can read only their own `profiles`, `video_progress`, `lesson_progress`, `question_attempts`, and `question_answers`.
- A user can update only their own `profiles.display_name` and `profiles.timezone`.
- A user cannot directly insert `profiles`; rows are created by the Auth trigger or existing-user backfill.
- A normal user cannot insert, update, or delete curriculum rows.
- A normal user cannot directly insert or update `video_progress`; use `save_video_progress`.
- A normal user cannot directly insert into `question_attempts` or `question_answers`; use `submit_question_set`.

## Function Permission Check

After `005_rpc_functions.sql`, run this in SQL Editor:

```sql
select
  routine_name,
  grantee,
  privilege_type
from information_schema.routine_privileges
where specific_schema = 'public'
  and routine_name in (
    'is_published_lesson',
    'validate_curriculum_data',
    'get_learning_home',
    'get_course_curriculum',
    'get_resume_target',
    'get_public_question_set',
    'submit_question_set',
    'get_answer_attempt_result',
    'get_course_progress',
    'save_video_progress'
  )
order by routine_name, grantee;
```

Expected:

- App-facing RPCs show `authenticated` execute permission.
- `validate_curriculum_data` does not show `authenticated`, `anon`, or `PUBLIC`.
- `is_published_lesson` does not show `authenticated`, `anon`, or `PUBLIC`.
- The SQL object owner can still execute owner-owned functions from SQL Editor.

## Idempotency Behavior

`submit_question_set` always takes advisory transaction locks in this order:

1. `user_id + client_request_id`
2. `user_id + lesson_id`

If the same `client_request_id` is reused for the same lesson, the existing result is returned with `idempotent: true`.

If the same `client_request_id` is reused for a different lesson, the function returns `IDEMPOTENCY_KEY_REUSED` and does not create a new attempt.

Before creating an attempt, `submit_question_set` validates that every published question in the lesson has at least two choices and exactly one correct choice.

## MVP Notes

- Email and password Supabase Auth is the only authentication method for this MVP.
- Existing connection-check tables are not used as formal tables.
- Cloudflare Stream administrative tokens must never be stored in the app or SQL files.
- Future features such as SNS, comments, gacha, shop, ranking, notifications, AI analysis, AI chat, and admin screens are intentionally not included.
