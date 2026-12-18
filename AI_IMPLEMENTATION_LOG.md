# AI Implementation Log

## 2026-07-22

- Read `AGENTS.md`, current `docs/` materials, and inspected archived documents as non-current references.
- Confirmed Expo dependency is SDK 54 compatible from `package.json`.
- Opened the official Expo SDK 54 documentation before writing files.
- Created Supabase SQL deliverables only after the user replied `設計OK`.
- Did not read, print, copy, or write `.env` values.
- Did not execute SQL against Supabase.

## 2026-07-23

- Applied requested pre-execution review fixes to Supabase SQL.
- Did not execute SQL in Supabase SQL Editor.
- Kept the MVP table set unchanged.
- Applied a second requested SQL review pass for idempotency key reuse, profile column privileges, question-data validation, and video playback URLs.
- Started Expo app Supabase integration after user approval.
- Confirmed `package.json` uses Expo SDK `~54.0.36`.
- Used the SDK 54 Expo documentation requirement and the Expo data-fetching guidance before changing code.
- Added Supabase Auth, session restoration, RPC wrappers, app error conversion, and a development-only Supabase check route.
- Did not edit already-executed Supabase migrations or seed data.
- Did not read or print `.env` values.
- Added the formal learning flow after the conditional implementation approval.
- Added `expo-video` through `npx expo install expo-video` for SDK 54-compatible playback in Expo Go.
- Implemented Home, Learning, Profile, curriculum, vertical video feed, question exercise, answer result, and course progress routes.
- Reused existing Supabase Auth, session routing, typed RPC wrappers, request ID generation, and app error conversion.
- Preserved `client_request_id` across failed answer submission retries and cleared it after success or `IDEMPOTENCY_KEY_REUSED`.
- Kept `app/dev/supabase-check.tsx` isolated from normal navigation.
- Did not modify Supabase migrations `001`-`005`, `seed.sql`, or database schema.

## 2026-10-01 Portfolio preparation by Codex

- Inspected current source, versioned Expo SDK 54 docs and project documents.
- Wrote an editable Japanese portfolio draft and generated/rendered its PDF.
- TypeScript passed; ESLint had 0 errors and 1 warning; Expo Doctor passed 17/18 checks (two patch-version mismatches).
- Captured the existing AuthScreen and its empty-input error in a local Web preview with temporary build configuration only.
- Did not read .env values, connect to the live database, submit an application, or publish anything.
- Did not change app implementation logic. Personal authorship/understanding is not established by this log.
