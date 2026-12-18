# Implementation Decisions

## 2026-07-22 Supabase MVP schema

- Expo SDK was confirmed as `~54.0.36` in `package.json`, matching the SDK 54 requirement in `AGENTS.md`.
- Current source documents were read before implementation. Files under `docs/archive/` were inspected, but not used as current requirements.
- The approved Supabase design maps specification names as follows:
  - `choices` -> `question_choices`
  - `answer_sessions` -> `question_attempts`
  - `answer_history` -> `question_answers`
- Curriculum IDs use `uuid` with `gen_random_uuid()` to match the implementation guide decision table.
- Public curriculum tables are readable by authenticated users only when published. General users cannot insert, update, or delete curriculum data.
- `questions.explanation`, `question_choices.is_correct`, and `question_choices.explanation` are not granted for direct client reads. They are returned only by result/submit RPCs after a user's own scored attempt exists.
- Lesson completion is based on all required videos viewed plus the first question attempt covering all published questions. Correctness is not required.
- Re-attempts are allowed, but only `is_first_attempt = true` attempts are counted for lesson completion and progress summaries.
- Video duration is constrained only to `duration_seconds > 0`. The 60-90 second guideline is checked by validation SQL/RPC rather than rejected by table constraints.
- Existing connection-check tables are not reused.

## 2026-07-23 pre-execution security review fixes

- Function default execution privileges are revoked from `PUBLIC`, `anon`, and `authenticated` before granting only app-facing RPCs to `authenticated`.
- `validate_curriculum_data()` is SQL Editor / owner-only and is not an app RPC.
- `video_progress` direct writes by authenticated users are blocked; writes must go through `save_video_progress`.
- Existing `auth.users` rows are backfilled into `profiles` with the same display-name rule as the Auth trigger.
- The Auth trigger/function use ClipLearning-specific names to avoid deleting unrelated triggers.
- `submit_question_set` re-checks `client_request_id` after the advisory transaction lock to avoid returning raw unique-constraint errors during concurrent submissions.
- Migrations now drop ClipLearning triggers/policies by name before recreating them, without dropping tables or deleting data.

## 2026-07-23 second pre-execution review fixes

- `submit_question_set` now takes advisory locks in a fixed order: `user_id + client_request_id`, then `user_id + lesson_id`.
- Reusing the same `client_request_id` for another lesson returns `IDEMPOTENCY_KEY_REUSED`.
- `submit_question_set` validates choice count and correct-choice count before creating attempts or progress.
- Existing auth user backfill now runs after the ClipLearning Auth trigger is created.
- Normal users can update only `profiles.display_name` and `profiles.timezone`; they cannot insert profile rows directly.
- `get_course_curriculum` includes `playback_url` in each video object.
- `save_video_progress` treats null boolean inputs as false.

## 2026-07-23 Expo app Supabase integration stage 1

- The app uses only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` for the Supabase client. The earlier publishable-key environment variable naming is no longer used.
- Supabase client creation remains centralized in `lib/supabase.ts`, so the app creates a single client instance through module caching.
- Session persistence keeps the existing `expo-sqlite/localStorage/install` storage path. This avoids adding a new storage package during the MVP integration and keeps persistence in one place. The official React Native quickstart commonly uses AsyncStorage, but this project already depends on `expo-sqlite` and had verified Supabase connectivity with the localStorage polyfill.
- Passwords, access tokens, complete sessions, answer contents, correct choices, explanations, and environment values are not logged by the app integration code.
- `processLock` is not imported from `@supabase/supabase-js` because the installed `2.109.0` root package typings do not expose it. The current MVP uses the existing storage path plus a guarded AppState listener for token auto-refresh.
- Authentication routing is centralized in `app/_layout.tsx`. The app renders only a session-restore loading state until auth status is known, then uses `router.replace` for auth/normal route transitions.
- Supabase integration checks are isolated in `app/dev/supabase-check.tsx` and are not added to the tab navigator.
- `submit_question_set` client idempotency uses one UUID per send operation. The development check screen preserves that ID across retry after a failed send and clears it after success or `IDEMPOTENCY_KEY_REUSED`.

## 2026-07-23 formal learning flow

- Formal tabs are Home, Learning, and Profile. The development Supabase check screen remains isolated under `app/dev/supabase-check.tsx` and is not linked from the normal user flow.
- `expo-video` was added with `npx expo install expo-video` because it is the SDK 54 first-party video library, is included in Expo Go, and supports the playback events needed to save progress from actual video state.
- Video progress is saved only through `save_video_progress`. The formal video screen does not provide a manual mark-viewed control.
- A video is marked viewed only from the `playToEnd` playback event. Ordinary position saves are throttled and never set `p_mark_viewed=true`.
- Seed video URLs are dummy URLs, so the current verification target is URL retrieval and graceful playback error handling, not successful Cloudflare Stream playback.
- Problem screens use `get_public_question_set` before submission and do not receive or display correctness or explanations before answering.
- `client_request_id` is generated when the answer submit action first starts. It is preserved across failed retries and cleared after success or `IDEMPOTENCY_KEY_REUSED`.
- Answer result screens use `get_answer_attempt_result` and are the only formal learning screens that display correctness, correct choices, and all choice explanations.
- UI images include future social or notification-like visual motifs, but MVP-excluded features such as comments, likes, notifications, rankings, AI, shop, and admin tools were not implemented.
- No database changes were required for this learning-flow implementation.

## 2026-10-01 Application portfolio packaging

- Prepared a source copy for an engineering application; original app code was not modified.
- Kept current implementation as evidence when older status notes described earlier stages.
- Removed EAS owner/projectId from the submitted app.json. Kept original web.output=static.
- Preview-only WASM/COEP/COOP and web.output=single settings are excluded from the source ZIP.
- Included only anonymous development seed data; excluded .env, existing archives, personal project documents, .git and generated files.
- Auth screenshots are actual local Web renders, not iPhone screenshots or successful sign-in evidence.
- Applicant name, dates, team size and code understanding are not inferred from implementation history.
