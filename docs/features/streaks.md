# Activity streak celebrations

A completed lesson, assessment (quiz, practice or mock), class quiz, battle,
Arrows/Pairs run, or past-question exam can show the existing streak animation.
The animation repeats for different completions on the same Lagos calendar day;
the server still counts only one streak day. A user/date/activity key suppresses
duplicate saves and result reloads. Storage persists those keys, with a memory
fallback when browser storage is unavailable. The host queues celebrations and
waits for native game result dialogs to close.

`20261203000300_all_activity_streaks.sql` adds game and class-quiz activity
triggers. Partial games and empty quiz submissions do not qualify. No old results
are backfilled. Assessment, lesson and battle tracking retain their existing
server rules. Past papers remain self-assessed: the authenticated completion RPC
checks an active published-course enrollment, an allowed paper for that course,
and at least one attempted question. It records participation and awards no XP.
Update `private.streak_past_papers` when adding or changing papers in the app's
past-paper catalogue. The exam result screen can retry streak sync after a
connection failure; reconnect also retries while the screen remains open.

Apply the migration before publishing the frontend. Use an isolated migration
plan to avoid applying unrelated pending migrations.

Verification:
- `node apps/web/tests/streak-feedback.mjs`: per-activity animation eligibility,
  same-day counts, duplicate retries, reloads, account isolation and blocked storage.
- `node scripts/test-per-answer-xp.mjs --activity-streaks-only`: all migrations,
  game/class-quiz/past-paper activity, enrollment, permission and daily-continuity
  checks in isolated PostgreSQL; no past-paper XP.
- `node scripts/test-activity-streaks-browser.mjs`: real Pair and Arrow players,
  repeated same-day celebrations, reload deduplication and modal ordering.
  Uses `PLAY_TEST_RUNTIME` and `PLAY_TEST_ORIGIN` as in the Play browser suite.

3 December validation: the production webpack build, web TypeScript, focused
ESLint, splash guard, event tests, complete-schema streak regressions and
activity browser checks passed. The class-quiz file retains its pre-existing
`setResponseDraft` effect lint error. Next.js also reported an existing dependency
security advisory; the build completed after its one-time reminder.

After explicit deployment approval on 3 December 2026, applied only
`20261203000300_all_activity_streaks.sql` using the reviewed isolated migration
plan. Verified both live completion triggers, all 38 allowed papers, authenticated
RPC access and anonymous execution denial. The frontend release follows main.
