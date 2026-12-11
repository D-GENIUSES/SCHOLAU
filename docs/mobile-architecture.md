# Scholau mobile architecture specification

Audit date: 7 December 2026. Status: architecture defined; implementation and release gates remain open.

## Scope and evidence standard

Accepted decisions: React Native with Expo, Android first; separate mobile repository; versioned private shared packages; full student, lecturer and administrator parity; native screens matching mobile web; shared accounts, permissions and progress; account-backed personal study data; online parity first; isolated staging; existing assessment rules preserved.

This audit uses the local working tree based on commit `4d3065b2a6ccece39728f9a32ea02b3a28f1f0c3`, including pre-existing uncommitted application and SQL edits. It does not establish the state of production. Do not publish packages from this dirty snapshot. Reconcile the final reviewed commit before implementation baselines are pinned.

- **Verified source** means inspected repository code or configuration.
- **Executed** means a check actually ran in this audit.
- **Proposed** means a design to implement, not an existing capability.
- **Unverified** means runtime, remote configuration or compatibility still requires evidence.

The [generated inventory](mobile-architecture-inventory.md) lists all 102 page files, 27 route handlers and 108 versioned RPC-name literals in the shared client. It includes dependencies from ancestor layouts and local imports. It is a discovery map, not evidence that every page works. Static traversal can overreport whole-file dependencies and miss computed calls. Regenerate with `node scripts/audit-mobile-architecture.mjs`.

## 1. Screen dependencies and working behavior

### Verified source

`apps/mobile/App.tsx` is a blank Expo starter. Its manifest declares Expo `~58.1.1`, React `19.3.0` and React Native `0.88.1`; it has no Supabase, shared-package, Router or notification dependencies. The starter currently lives in the monorepo and must be moved or recreated in the separate repository, not treated as an implemented mobile app.

| Product surface | Existing dependency boundary | Native implementation requirement |
| --- | --- | --- |
| Registration, verification, login, recovery, onboarding | Supabase Auth, web auth routes, profile/academic RPCs | Native session adapter, validated callbacks, registration intent and role routing |
| Home, profile, people, leaderboard, notifications | Shared API/hooks, private realtime signals, photo HTTP routes | Native views and account-scoped query cache |
| Catalogue, courses, lessons, notes, flashcards, videos, past questions | Published content RPCs, public-course server helpers, lesson asset HTTP routes | Native content renderer; explicit math, media, file and sharing adapters |
| Topic quizzes, mocks, attempts/results, challenges, class quizzes | Versioned RPCs and authoritative database rules | Match each assessment mode; never unify different grading/reveal policies |
| Battles, queue, lobby, invitations | RPCs, private realtime channels, browser integrity hooks | App lifecycle adapter, reconnect/refetch, server deadlines |
| Timetable, planner, resume positions, puzzles | Mixture of server RPCs and browser local storage | Ownership migration and conflict handling described below |
| Lecturer courses, classrooms, rosters, quizzes/challenges, announcements | Shared RPCs plus server-rendered loaders and HTTP generation/import | Extract reusable contracts; build native editor, exports and membership views |
| Lecturer materials and camera scan | R2, ingestion worker, Gemini, browser media/download APIs | Native picker/camera/export; processing stays on server |
| Administrator dashboard, review, imports, offerings, users, reports, audit, submissions, premium and publication | Shared admin RPCs, direct selects and privileged web handlers | Full native administration; preserve server role checks and review transitions |
| Public course links, shared questions, classroom/battle invites, notification links | Website URL routes and token handlers | Route mapping with login continuation and authorization after opening |

Student material uploads are explicitly disabled: `apps/web/app/api/student-materials/route.ts` POST returns 403. Preserve that behavior; GET remains a private source-download capability. A visible route or historical feature guide does not authorize re-enabling removed features.

### Runtime parity gate

For every product page in the inventory, record role, fixtures, route parameters, API reads/writes, expected outputs, empty/error states and proof on web and Android. Cover anonymous, student, lecturer pending/approved, administrator, deactivated user and wrong-course user. Design-preview routes are development fixtures, not release screens. Shared layouts must also pass navigation and role-switch testing.

No authenticated browser or Android walkthrough was performed in this audit. Full screen parity is therefore unverified. Source-level tests below establish narrower behavior only.

## 2. Shared-package compatibility

### Verified source

- `packages/api/src/client.ts` injects a Supabase client into `createScholauApi`. It defines client platform/build/API-version headers and request keys for selected mutations. This is a suitable reuse boundary.
- `packages/api/src/react.tsx` uses React Query and an API context. However, `useMaterialIngestionJob` fetches a relative `/api/material-ingestion` URL with browser cookie credentials. This requires transport injection for native use.
- `packages/api/src/realtime.ts` uses private channels and refetches authoritative state on reconnect. Keep the signal/refetch model.
- `packages/core` exposes domain utilities separately from `./ingestion`, but its package dependencies still include `@google/genai`; ingestion includes `Buffer`, `process.env` and `node:crypto`. Do not ship the server ingestion module to mobile.
- Tokens contain browser CSS and a Tailwind export. Native consumers need a platform-neutral token export and conversion of CSS values to React Native styles.
- All three packages are `private: true`, export TypeScript source and use workspace resolution. They are not configured as separately consumable private registry releases. No EAS configuration or package-release workflow was found in the inspected files.

### Proposed package contracts

Keep the existing repository authoritative for backend migrations and shared-package source. Publish immutable, versioned builds of `@scholau/core`, `@scholau/api` and `@scholau/tokens` to an access-controlled registry; mobile consumes pinned versions in its own lockfile. Registry choice is unresolved; GitHub Packages is a candidate given the existing GitHub workflow. Publishability and registry privacy are separate: replace the publication-blocking manifest flag only as part of a configured private registry release.

- Core: domain types, schemas, formatting, assessment presentation helpers. Move AI/file-processing dependencies to a server-only package or entry point with an enforced import boundary.
- API: Supabase RPC adapter, exported response types, errors, query keys, React hooks, realtime; inject HTTP base URL, access-token getter and fetch implementation. Typed HTTP errors must distinguish 401/403, conflict, validation, rate limit and retryable transport failures.
- Tokens: portable colors, numeric spacing/radii and typography mappings. Keep web CSS/Tailwind under explicit web exports. Native UI components remain in mobile.
- Publish JavaScript plus declarations with explicit exports and resolved internal package versions. Verify the tarball in a clean external consumer; workspace typechecking alone does not validate publication or Metro.
- Keep one React installation per app. Test the actual Expo 58 dependency set, package peers, Metro imports and Android release bundle. Inject a native cryptographic UUID implementation for request keys instead of relying on the client's `Math.random` fallback.

Mobile layout: `src/app` for Expo Router routes, `src/features` for role/domain screens, `src/components` for native primitives, and `src/platform` for auth, HTTP, storage, lifecycle, push, media and files. Shared packages must never import these directories or Next.js modules.

## 3. Database contracts, authorization and migration state

### Verified source and limits

The source inventory contains 216 migration files. Every one of the 108 versioned RPC-name literals in `packages/api/src/client.ts` has a textual SQL function definition. This does not validate argument signatures, result shapes, later drops, grants, all direct database calls or deployed migration state. The client accepts `SupabaseClient<any, any, any>` and casts RPC results; TypeScript success is not database contract verification.

SQL regression suites exist under `supabase/tests/database`. CI starts a disposable Supabase instance, reapplies migrations and runs pgTAP. That workflow does not deploy remote migrations. Production and staging migration ledgers, drift, enabled providers, realtime permissions and cron configuration were not queried.

### Proposed security and contract boundary

Web and mobile production use the same production Supabase project and R2-backed services. Staging web and mobile use a separate Supabase project, storage bucket, worker secrets, OAuth configuration and notification credentials. No production user data or secrets in preview environments; use synthetic fixtures.

The client holds only the public Supabase URL/key and user session. Database authorization derives identity from verified JWTs and roles/enrollments from database state. Client-selected roles, offering IDs and route guards never confer authority. Service-role, R2, Gemini, scheduler and push-provider credentials stay server-side.

Retain RLS and explicit authorization inside security-definer functions. Check fixed search paths, grants, owner scope and private-schema isolation for every changed RPC. Preserve account erasure/deactivation across new personal-data and push-registration tables. Recheck permission at file download and push delivery time, not only at initial creation.

Generate database types from the validated staging schema and verify every consumed RPC signature, return envelope and error code against package contracts. Cover anonymous access, wrong owner, wrong offering, pending lecturer, revoked role, stale revision and replayed request keys. Audit direct selects separately from RPCs.

### Assessment invariants

Use existing start/resume/save/submit RPCs and server time. Preserve question-version snapshots, shuffled display mapping, attempt limits, opening/closing windows, XP rules, reveal timing and idempotency for each assessment family. Lecturer quiz functions use revisions and `STALE_REVISION`; do not blindly retry conflicts. Feature prose mentions older v1 calls while the current client uses v2 for some start flows: the latest SQL chain and tests determine the contract.

Native backgrounding is not mechanically equivalent to browser focus loss. Implement lifecycle reporting only after validating it against the existing integrity rules; permission dialogs and OS interruptions must not silently introduce new penalties. On resume refetch deadline/state before accepting another answer. Online-first means no promise that an offline submission counts before a server deadline.

## 4. Native authentication, push and file-processing boundaries

### Authentication: verified gap

`apps/web/lib/supabase/request-auth.ts` verifies supplied bearer credentials and never falls back to valid cookies after an invalid header. Eleven authentication/security regression tests passed in this audit.

Its middleware bearer allowlist contains only `/api/profile-photo`, `/api/lesson-assets`, `/api/account/photo`, `/api/course-materials`, `/api/admin/content-sync` and `/api/material-ingestion`. Handlers for lecturer quiz generation/import, lecturer scan extraction, student-material downloads and admin course-material downloads use `getRequestSupabase` but are absent from that allowlist. A bearer-capable handler therefore does not make the full request path native-ready. Admin user mutations and registration flows also retain cookie-specific dependencies.

### Proposed auth flow

1. Mobile initializes one Supabase client with persistent session storage, lifecycle-aware refresh and environment-specific client headers. Keep credentials out of logs and ordinary query persistence; validate a secure storage adapter against real session sizes and rotation.
2. Use the system browser for OAuth with PKCE, a controlled app callback and allowlisted redirect destinations. Handle cold/warm launch, cancellation, duplicate callbacks, expired links and recovery links. Preserve email verification, lecturer application metadata and pending-registration semantics; do not replace the current signup flow with a bare `signUp` call.
3. Mobile uses an absolute HTTPS backend origin and fresh bearer token for HTTP services. Cookie clients retain origin/CSRF checks. Broaden middleware access only for endpoints that independently validate identity and authorize the operation; standardize unauthorized API responses as JSON rather than login HTML.
4. After login, load profile/roles from the backend before entering role navigation. On logout or account switch cancel queries, unsubscribe realtime, clear account caches and revoke the installation's push association. A stale response from the old session must not populate the new account.

### Push: verified and proposed

Current `supabase/functions/push-delivery/index.ts` delivers Web Push with VAPID and browser subscription endpoints. It uses a dedicated scheduler secret, job leases, delivery authorization and bounded retries. This is not an Expo push provider.

Add a native registration model keyed by installation and environment, bound to the authenticated user; track provider token, platform, enabled state, rotation and last seen. Keep the existing notification inbox and policy as the source of truth. Extend delivery jobs with a provider discriminator and native sender. Proposed provider: Expo Push Service, which forwards through FCM/APNs; configure Android FCM credentials separately for staging/production. Process tickets/receipts, retire invalid tokens and respect existing category/consent/expiry rules. OS notification permission and account preferences are distinct states.

Payloads contain minimal routing identifiers; opening a notification reauthenticates and fetches authorized content. Test foreground, background, terminated app, logout, token rotation and wrong-account opening on a physical Android development build. No native push configuration or delivery was verified here.

### Files: verified and proposed

R2 access and Gemini processing live in web server code. The ingestion upload handler accepts a maximum of 50 MB by its own constant; actual hosting request limits are unverified. It writes the object before `create_material_ingestion_job_v1` performs the domain operation. Add role/offering authorization before durable upload and orphan cleanup. File extension/MIME checks alone are not full content validation.

Mobile sends selected/captured files to an authorized service; the server validates file size, type, ownership and permitted course operation. Long-running parsing/generation uses durable job state and a worker. The current best-effort HTTP worker wakeup must not be the only recovery mechanism: confirm scheduler/lease recovery in staging. Use idempotency for upload/job retries; the current handler creates a fresh request UUID server-side, so test duplicate-job behavior explicitly.

For files exceeding host limits, introduce scoped short-lived upload authorization plus a finalize RPC that checks actual object size/hash and caller authorization. Keep R2 credentials server-side. Downloads use authenticated streams or short-lived authorized URLs. Native camera, document picker, save/share, PDF and CSV exports need adapters; DOM blobs, anchors, canvas, speech synthesis and embedded web media cannot simply be copied into React Native.

## 5. Local storage ownership and cross-device conflicts

### Verified source

| Data | Current storage behavior | Required disposition |
| --- | --- | --- |
| Planner tasks/countdowns | `student-feed.tsx`, local `scholau:planner:<owner>` array | Account-backed records; deterministic import and duplicate protection |
| Timetable | `get_my_timetable_v1` / `save_my_timetable_v1`, with legacy local import | Already account-backed; add concurrency control rather than duplicate schema |
| Lesson reading position | `lesson-stepper.tsx` local storage | Account-backed cursor if cross-device resume is promised |
| Puzzle progress | Server run APIs plus local in-progress board/cursor | Preserve server-completed runs; synchronize personal drafts explicitly |
| Lecturer quiz draft backup | Local key includes offering and quiz, not user | Add account scope; server draft revision remains authoritative |
| Lecturer scan session | Global `scholau:lecturer:exam-scan:v1` key containing student records | Fix account ownership; define server-backed draft retention and access |
| Sound, dismissals, recent searches, push device state | Browser local/session/IndexedDB | Classify preferences versus device-only state; never synchronize provider secrets as study data |

The timetable SQL overwrites the complete slots array and has no expected-revision argument. Its scheduler lock prevents certain reminder races, but does not prevent stale cross-device edits from overwriting newer data.

### Proposed synchronization contract

Use typed domain records instead of one unvalidated JSON store: planner entry `(id, owner, kind, title, due_date, timezone, revision, updated_at, deleted_at)`; learning cursor `(owner, lesson_version_id, position, revision)`; personal draft records for puzzles/scans where needed. Exact schemas are implementation proposals. Content flashcards/notes and personal annotations are different entities; do not duplicate published content into personal records.

Each mutation supplies stable entity ID, request key and expected revision. Server derives owner, validates payload, atomically checks revision, increments it and returns authoritative record/server time. Revision conflict returns current state; clients offer reload or deliberate merge instead of silently retrying. Independent planner records merge independently. Timetable gets a backward-compatible revision-aware RPC; migrate web writes too, because legacy whole-array writes would defeat native conflict protection.

Use tombstones and a server cursor for incremental synchronization; fetch after reconnect/foreground. Version-bound cursors must be reconciled when lesson content changes. Do not apply last-write-wins to scores, assessment answers, roles or lecturer publication drafts.

Import browser-owned data only after identifying its signed-in owner. Use import keys derived from owner/source schema/entity and preserve the local source until a successful server acknowledgment. Do not automatically attach unowned scan data or guest data to the next signed-in account. Both web and mobile switch to the account-backed APIs in the same rollout. Account erasure deletes synchronized personal data and associated objects.

Initial mobile cache is account-scoped, disposable and not an offline learning promise. Never cache unrevealed answer keys. Broader content downloads and offline mutation queues remain a later phase with explicit conflict, content-version, expiry and assessment policies.

## 6. Deployment, package publishing and release configuration

### Verified source

Root CI checks web/workspace lint, types and build; database CI is separate. Mobile has no lint/typecheck/build scripts wired into those root tasks. `docs/operations/vercel.md` and root instructions identify `main` as the only active branch and production source. Historical Netlify instructions mention staging and conflict with that policy; they are not evidence of an active staging environment.

### Proposed environments and release sequence

Use explicit environment bindings, not branch names, as the isolation boundary. Preserve the existing branch policy. Mobile repository uses its own main/release tags. Provision a separately configured staging backend and web API deployment; production main must not acquire unfinished mobile behavior accidentally. Gate additive features until supported clients are ready.

1. Reconcile uncommitted source changes, pin the audited commit and compare local/staging/production migration ledgers without printing secrets. Resolve drift before migration.
2. Replay the full SQL chain in disposable Supabase; run authorization and assessment regressions. Promote additive migrations to isolated staging and verify against synthetic role fixtures.
3. Release shared packages from a clean pinned commit after type, contract, export and Metro consumer tests. Use CI-only registry write credentials and read-only installation credentials; never expose tokens in an app bundle.
4. Ship bearer-capable server adapters and account-data endpoints to staging. Exercise old web and new native clients against the same schema.
5. Configure EAS project ownership, Android application ID, signing, development/preview/production profiles, environment variables, version/build numbers and store credentials. These values are unresolved and must be assigned before the first distributable build.
6. Configure app links, OAuth callback allowlists, recovery links and push routing for each environment. Keep staging app identity distinct so both builds can coexist.
7. Verify production release bundle and physical-device role workflows; use Play internal testing before wider release. Native dependency/config changes require a new compatible binary; OTA updates must remain within runtime/channel boundaries. Define API minimum supported build policy and keep old clients working during rollout.
8. Promote backward-compatible backend changes before clients that require them. Roll back web/mobile independently while retaining compatible additive schema; do not delete newly synchronized user data during rollback.

Release evidence must record commit, package versions, schema version, backend environment, build ID, test results and rollback target. Log correlation IDs, endpoint/RPC error codes and job outcomes without tokens, student documents or answer payloads. Monitor auth failures, stale revisions, upload failures, worker backlog and push receipt errors.

## 7. Component and data-flow model

```mermaid
flowchart TD
  W[Web UI] --> P[Versioned core / API / tokens]
  M[Native role screens] --> P
  M --> A[Native auth / storage / media / lifecycle adapters]
  P --> S[Supabase Auth and authorized RPCs]
  P --> H[HTTPS service boundary]
  H --> S
  H --> R[Private R2 objects]
  H --> J[Ingestion jobs and server worker]
  J --> G[Server-only Gemini processing]
  S --> D[Postgres rules / roles / progress / personal data]
  D --> N[Notification inbox and authorized delivery jobs]
  N --> B[Web Push provider]
  N --> E[Native Expo push provider: proposed]
```

A login creates a device session for the same account; it does not copy browser cookies. A study mutation travels through the shared contract to an authorized RPC; database state is canonical and clients refetch on invalidation. A file goes through an authorized server upload/job boundary. A notification is created once in the backend and delivered through platform-specific providers. Each environment has a separate instance of this topology.

## 8. Validation results and implementation gates

### Executed

- Static inventory: 102 pages, 27 route handlers, 108 shared versioned RPC-name literals, 216 migrations; no unmatched RPC-name definitions.
- `node --test apps/web/lib/supabase/request-auth.test.mjs apps/web/lib/security-auth.test.mjs`: **11 passed**, including invalid-bearer isolation, callback/recovery handling, refresh and origin guards. These are local regression tests, not a live identity-provider test.
- Installed TypeScript compiler, `--noEmit`, for API, core and tokens: **passed**. For these packages the declared lint script is also TypeScript checking.
- Mobile TypeScript: **failed** because Expo/React Native/status-bar packages and Expo base tsconfig are not locally resolved. This does not prove SDK incompatibility; dependencies must be installed before that can be assessed.

### Environment-limited checks

- pnpm entry point attempted to obtain pinned pnpm `12.11.2`; registry DNS failed (`ENOTFOUND`). Used the installed TypeScript compiler for shared-package checks instead.
- Docker engine unavailable; full local Supabase migration replay/pgTAP not run.
- Lecturer quiz SQL fixture could not start: its external `.legal-test-runtime` lacks `@electric-sql/pglite`. No SQL assertions executed in that attempt.
- No installed mobile lint script; no native build, Metro bundle, device test, published package installation, remote database audit, OAuth-provider round trip or actual push delivery verified.

### Required before implementation can be called ready

| Gate | Concrete evidence required |
| --- | --- |
| Screen behavior | Completed per-page role/action matrix using the inventory, with web baseline and Android acceptance recordings |
| Shared packages | Clean registry tarball installed in independent Expo app; Android Metro and release build pass |
| Schema and authz | Full migration replay, staging ledger/diff, generated types, RPC payload checks, RLS/role tests |
| Auth and HTTP | Bearer coverage through middleware and handler for every private endpoint; real signup/login/recovery/account switching |
| Assessments | Two-device resume, deadline, grading, reveal, attempt-limit and integrity behavior unchanged |
| Personal data | Web/mobile create/edit/delete/import/conflict tests; account separation and erasure |
| Media and push | Real Android upload/download/camera/export; worker recovery; native push receipts and authorized routing |
| Release | Registry/EAS/Play ownership, staging separation, signed build, environment checks and rollback rehearsal |

Architecture work can proceed from this specification. It is not a claim that backend parity or release readiness has already been achieved.

## External implementation references

Checked against official documentation on the audit date; revisit version-specific APIs when implementation begins.

- [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/) — matches the declared Expo major version.
- [Supabase React Native authentication](https://supabase.com/docs/guides/auth/quickstarts/react-native) — native client/session integration baseline.
- [Expo push notification architecture](https://docs.expo.dev/push-notifications/overview/) — Expo delivery through FCM/APNs.
