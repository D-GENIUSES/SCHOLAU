# Play: compact solo puzzles and Battles

Play remains at `/battles`. The original battle lobby lives at `/battles/lobby`;
legacy `?offering=` and `?friend=` entry links still open it. Match, queue and
invitation URLs retain their existing behavior. Solo routes are `/play/arrows`
and `/play/pairs`, optionally accepting `?level=<published-level-id>`.

The first release includes 12 curated Arrows levels (4×4, then 5×5), 12 Pairs
levels (six pairs in a 4×3 grid), personal bests and resumable games. Sudoku,
Lights Out and daily challenges are deferred. Puzzles never write to academic
attempts or battle tables. Verified first clears now award XP.

## Persistence and validation

`get_puzzle_library_v1()` returns enabled immutable levels, the latest run per
level and best completed move counts. `save_puzzle_run_v1(id, level_id, moves)`
replays up to 4096 moves and derives completion in PostgreSQL. UUID run IDs make
identical saves idempotent; accepted move logs can only be extended. Stale or
divergent updates fail instead of replacing another tab's state. All writes
are authenticated security-definer RPCs with an empty search path. Private
tables have RLS and no browser grants. Account deletion cascades to runs.

The player responds locally, saves each accepted move to account-scoped local
storage, and syncs at five-second checkpoints, pause, visibility changes,
navigation, completion and reconnect. Local state is replayed before restoration.
Pending saves remain on-device; network retries are bounded by checkpoints.
Do not promise delivery during browser shutdown. Cloud conflicts require reload;
local storage failure is displayed. A loaded game can continue offline; first
loading a level still requires the backend. Pairs cards are client-visible, so
records are personal; modest first-clear XP is awarded after verification.

Published level IDs, rules versions and cell data must never be edited in place.
Publish a new ID for changed content. `enabled=false` removes a level; disabling
all levels for a game removes its catalogue card and prevents further saves.
Existing records stay retained. Do not delete migration history for rollback.

## Verification and release

- `node scripts/test-play-puzzles.mjs`: engine/SQL parity, solvability, invalid
  moves, ownership, idempotency, conflicts, limits and record preservation.
  Uses PGlite from `XP_TEST_RUNTIME` or `../.xp-test-runtime`.
- `node scripts/test-per-answer-xp.mjs`: complete migration compatibility and
  existing assessment/battle/reward regressions in isolated PostgreSQL.
- `node scripts/test-play-ui.mjs`: development-only fixture at
  `/design-preview/play`, real player, intercepted API, mobile widths, pause,
  refresh, offline sync, completion and restart. Requires Playwright and Edge;
  set `PLAY_TEST_RUNTIME` and `PLAY_TEST_ORIGIN` when using different locations.
- Run workspace typechecks, changed-screen ESLint and the production build.

Apply `20261130000100_play_puzzles.sql` before deploying the frontend. Keep the
existing project and credentials. Verify the migration plan contains only
reviewed pending migrations. Monitor puzzle RPC failures and ensure existing
Battles links remain usable if puzzle loading fails. Production release status
must be recorded separately from local verification.

The historical migration `20261123000000_fix_classroom_quiz_student_access.sql`
was recovered verbatim from the linked project's migration statements to
reconcile an existing missing local file; remote history was not repaired or reset.

30 November 2026: applied only the Play migration to the existing linked Supabase
project using an isolated migration directory. Verified 12 levels per game,
anonymous RPC execution denied and direct authenticated table writes denied.
Other pending quiz/league migrations were excluded. Future deployments of older
pending migrations must review the CLI migration plan and any `--include-all`
requirement; they were not silently applied as part of Play.

## Winding arrow paths

The reference-matching update uses individual continuous arrow paths, not maze
walls or square arrow tiles. Every tap removes one entire path when the ray
ahead of its tip is clear. TypeScript and PostgreSQL check the same occupied
cells. Published v1/v2 levels and runs remain archived; v3 levels use new IDs,
`height` and `paths` data. The 12 new levels progress from 8 arrows / 9 bends /
dependency depth 2 to 29 arrows / 83 bends / depth 5. Generation and tests assert
increasing arrow counts, nondecreasing bends and nondecreasing dependency depth.

The interface uses a plain cream SVG board with thin dark strokes, a 400 px
column and a board viewport capped at 380 px high. Dense boards have optional
zoom contained inside the viewport. Each path supports mouse, touch and keyboard.
The server derives completion by replaying full-path removals; previous safety,
ownership, retry and XP boundaries are preserved. Migration versions 00201 and
00300 are unique alongside the existing 00200 league migration.

## 3 December 2026: rewards and progression

Migration `20261203000200_puzzle_rewards_and_progression.sql` publishes new
immutable Arrow boards (19–35 arrows) and extends Pairs to 100 levels. Existing
Pair levels 1–9 retain 12 cards; level 10 has 22, level 30 has 32, level 50 has
42, and every subsequent 20 levels adds 10 cards. New symbols use numbered cards.
Old boards and records remain archived. Larger boards allow up to 4096 moves.

Both games award 5 XP plus 5 per full 10 arrows or matching pairs, once per
game and level ordinal. The completion trigger runs after server replay and uses
the existing transactional XP ledger and totals. Retries, restarts and future
board replacements cannot earn the same ordinal reward again. Offline wins earn
XP only after successful sync. No retroactive awards are made for old wins.
Pair faces are client-visible, so these modest rewards measure completion, not
competitive skill. Apply the migration before releasing the updated player.

Release validation: production webpack build, web TypeScript, changed-screen
ESLint, splash guard and 2,697 legacy puzzle checks passed. Complete-schema
game tests solved all 112 boards and verified long Pair runs and one-time
ledger awards. Focused Pair browser checks passed at 320/390/768 px, including
numbered faces and milestone sizes. The broader XP suite stops at the existing
legacy leaderboard permission test; the full browser suite timed out at its
Arrow reload assertion. Neither suite is reported as fully passing.

Applied only the game migration to the linked production project on 3 December
2026 after reviewing an isolated dry-run plan. Verified live board counts,
Pair milestones and the completion trigger. The unrelated pending standalone
question wording migration was excluded.
