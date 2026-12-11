# Practice option corrections

The shared correction renderer covers attempts, immediate review, lesson checks, past papers, guest quizzes, public topic reports, shared questions and battle results. Lecturer assessments are unchanged.

Private option explanations are keyed by question version and option UUID. Existing reveal checks remain in force. Course-note references resolve only to an accessible, published lesson version and exact section. Missing references render nothing. Notes open in a new tab to preserve the correction state.

Apply migrations 20261206000100 through 20261206000300 before releasing the client. They have been tested locally, not applied to production in this task. New publications require complete option explanations; existing published questions remain available. Admin editing/import and the reviewed backfill RPC preserve option identity.

Checks: `node scripts/test-practice-corrections.mjs`, `node scripts/test-practice-feedback.mjs`, `node scripts/test-practice-corrections-browser.mjs`, and `node scripts/audit-practice-corrections.mjs --require-complete`. The browser fixture uses local Edge and saves screenshots under ignored output/practice-corrections/browser.

Content rollout is incomplete. Run the audit for exact coverage; 350 local MCQs have no verified answer key. Existing corrections remain until substantive option explanations are reviewed. Bulk Gemini generation was stopped at the user’s request; do not resume it without renewed authorization. No production deployment was performed.
