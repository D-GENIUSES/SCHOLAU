# Past Questions Bank

Administrators use `/admin/past-questions` to browse university, faculty, department, course and academic year, import source documents, review drafts and publish exams. Shared courses reuse the same paper; optional department restrictions limit visibility. Practice sets and undated exams remain distinct.

The bank stores a mutable draft and immutable published versions. Optimistic revision checks reject conflicting edits. Deletion is recoverable; restoration returns a draft. Student sessions retain their opened version and record participation against that version. Missing answer keys remain ungraded.

## Release status — 15 December 2026

Implemented locally, not deployed. Database regression tests verify migration of 99 sets / 1,630 questions, publication, access restrictions, historical sessions, trash, asset permissions, duplicate imports, retries and expired worker leases. The browser harness covers student practice and the administrator hierarchy/editor at desktop and mobile widths. Type checks passed for web, core and API. A full production build was not confirmed.

The linked database migration inventory contains pre-existing missing/duplicate migration versions dated 3 and 6 December. Do not run a blanket `db push --include-all` or repair their history as part of this feature without inspecting those changes.

## Deployment order

1. Back up the existing database schema and academic catalogue. Preserve the tracked `apps/web/data/past-papers.json` as the immutable pre-migration source. Review existing migration-history discrepancies separately.
2. Apply only the four new migrations `20261215000100` through `20261215000400`, in order. The content migration aborts if a source course has no unique offering in Adeleke University. Resolve any reported mapping before releasing the app. One legacy GST 111 option is empty: migration preserves it; republishing requires correction.
3. Confirm bank totals of 99 papers and 1,630 questions and verify enrolled student/admin access. Check source/image links, question ordering and historical year labels.
4. Reuse existing R2, Gemini and `INGESTION_WORKER_SECRET` settings. Supabase Vault's `ingestion_worker_secret` must match. Its `ingestion_worker_url` must end in `/api/material-ingestion/worker`; the new cron job derives `/api/past-paper-import/worker` on the same origin and wakes it every minute.
5. Uploads over 4 MB go directly to private R2 using a ten-minute signed PUT URL. Configure bucket CORS for the exact production origin, PUT, and the `Content-Type` / `x-amz-meta-sha256` headers; preserve existing rules. No public bucket access is needed. Smaller documents and diagrams use server-proxied uploads.
6. Run checks and deploy through the repository's main-branch Git workflow. Verify the deployed commit, an actual AI import, source preview, publication and an enrolled student opening the paper. These live checks have not been performed.

Rollback the web commit before changing database objects. Retain the additive bank tables and any new drafts/versions; do not delete uploaded sources or histories. The original JSON supports the old web version, but cannot represent edits made after cutover. Export new bank content before any later destructive rollback.

## Import and asset behavior

PDF (including scans), DOCX, JPG and PNG are supported, up to 50 MB per document. Extraction creates one draft per detected exam. Workers claim jobs with leases, retry failures up to three times, recover abandoned leases after twelve minutes and never publish. A file hash deduplicates imports within each university. Matching course/year papers generate a review warning rather than silently merging historical questions.

DOCX extraction uses text and requires a source comparison for embedded diagrams, equations and tables. Administrators can attach diagrams to saved drafts. Source documents are available to administrators through short-lived signed links; student diagram requests check enrollment and the paper's published/opened version. Missing or uncertain metadata must be reviewed explicitly.

## Checks

From the repository root:

```text
node scripts/test-past-bank-database.mjs
node scripts/test-past-papers-browser.mjs
```

These reuse the repository's existing PGlite and Playwright test runtimes. From `packages/core`, run `node --import tsx --test src/ingestion/past-paper-extract.test.ts src/past-papers.test.ts`. The browser suite uses mocked RPC responses; the database suite exercises the actual new SQL against isolated fixtures. Neither substitutes for live configuration verification.
