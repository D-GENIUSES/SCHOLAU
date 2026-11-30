# Lifetime XP leagues

The leaderboard at `/leaderboard` shows only the signed-in student's league. Faculty and global filters have been removed.

| League | Minimum lifetime XP |
| --- | ---: |
| Bronze | 0 |
| Silver | 1000 |
| Gold | 3000 |
| Diamond | 7000 |
| Ruby | 15000 |

Membership is derived from `user_points.total`. Existing accounts require no backfill. There are no seasons, resets or limited-size cohorts. Correcting a balance also corrects membership.

`get_league_leaderboard_v1(p_cursor, p_limit)` derives membership from the authenticated user, returning `league_id`, `leagues`, `xp_total`, `rows`, `me`, `as_of` and `next_cursor` in the normal envelope. Hidden students retain progress but have no public rank. Inactive and hidden accounts are excluded before ranking. Ties use registration time, then user ID.

Cursors carry the league ID. A cursor from a previous league is rejected; the web client resets pagination and fetches the current league. Cache invalidations for earned XP continue to refresh the leaderboard.

Overtake notifications only apply within an unchanged league. Promotion does not generate overtake notifications. Pending pushes become irrelevant when either participant leaves the recorded league. Existing non-league ranking pushes are suppressed.

## Validation

Run `node scripts/test-leagues.mjs` from the repository root. Like the existing XP test scripts, this uses PGlite from `XP_TEST_RUNTIME` or `../.xp-test-runtime`. The script executes the migration against a minimal schema and checks thresholds, ordering, pagination, isolation, visibility, promotion and notification relevance.

The development preview is `/design-preview?state=leaderboard`.

## Release

Migration `20261130000200_league_leaderboard.sql` and the web client must be released together. The migration revokes authenticated access to `get_leaderboard_v1`; older clients using global/faculty RPC calls will require a refresh. Do not deploy the client before the new RPC exists. Production database migration has not been performed as part of local validation.
