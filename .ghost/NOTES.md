# Task notes

Written by Ghost Code from the task's records after each save.

## Goal
Each Part 1, 2 and 4 check has your real result; every failure has a failing test and a small fix; nothing is merged

## Done
- Make password-reset email links work on websites (failing test first)
- Part 5: each language has its own page address, and a switch
- Part 5: right language details for search and screen readers, right-to-left
- Part 5: studio shows missing words; times and money per language

## Left
- Real-service tests of Parts 1, 2 and 4 (needs your sign-in) (in progress: its work so far is in this save, not checked yet)

## Decisions
- Part 4 is tested in a web browser only; real phones, Firebase and Apple wait for later
- Payments (Stripe) are not part of this test
- The Supabase project has no real people's data

## Files touched
- ADMIN.md
- docs/next-plan.md
- docs/test-results.md
- src/admin/Editor.tsx
- src/app.config.ts
- src/lib/site.tsx
- src/main.tsx
- src/online/words.ts
- src/studio/Languages.tsx
- src/studio/Studio.tsx
- src/web/built.tsx
- src/web/design.ts
- src/web/index.tsx
- src/web/languages.ts
- src/web/more.tsx
- src/web/say.ts
- supabase/setup.sql
- tests/admin-rerun.test.ts
- tests/email-link.test.ts
- tests/language-words.test.ts
- tests/languages.test.ts
- tests/owner-link.test.ts
