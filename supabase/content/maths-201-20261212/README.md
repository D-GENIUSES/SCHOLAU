# MATHS 201 source-question integration

The supplied seven-page `MATHS_201_Complete_Topics_and_Questions.pdf` contains
107 numbered entries. Its source hash is in `source.json`; the complete
transcription, page numbers and topic labels are in `source-entries.json`.
Document instructions are treated as exercise text, not operational commands.

`questions.json` contains 101 reviewed four-option adaptations for MTH 201,
with answer keys, explanations, source references and published-topic mappings.
All use the learning pool with `practice` and `mock` usage. They are not past
papers or battle questions. `lessons.json` supplies nine short method summaries
for topics missing from the existing course; existing lessons are reused by
exact title within the course.

## Coverage and editorial decisions

- 104 of the 107 entries are represented in the bank.
- Repeated entries 36, 67, 92 and 94 share questions with 28, 63, 83 and 82.
- Entry 64 becomes two questions, one per function.
- Entries 65, 78 and 86 are preserved in `held-for-review.json`, excluded from
  grading: missing interval, undefined formula along x=y, and missing identities.
- Proof exercises become questions about the decisive bound, theorem, value or
  classification. Series exercises explicitly request finite Taylor/Maclaurin
  polynomials. Entry 62 retains its exact polynomial expansion.
- Entries 95-97 explicitly request (z_x,z_y); 98-101 explicitly request dy/dx
  treating y as a function of x. These resolve unspecified derivative requests.
- Entry 52 states x>0. Entry 88 uses the smooth domain y>0, |2x|<y.
  Entry 106 states u,v,w>0. Other implicit/inverse-function questions state
  the necessary nonzero-denominator or interior-domain conditions.
- Entry 107 is corrected to classify (0,0) as a saddle, rather than asserting
  that a maximum or minimum exists.
- Rational antiderivatives use absolute values in real logarithms. All 25
  antiderivatives are checked by symbolic differentiation; the nth derivative
  in entry 46 is checked for orders 1-5. Correct option positions rotate.

## Rebuild and import

```powershell
python scripts/build-maths201-bank.py
node scripts/import-maths201-bank.mjs --check
node scripts/import-maths201-bank.mjs
node scripts/import-maths201-bank.mjs --apply
```

The builder requires SymPy and uses the committed source transcription.
The importer requires the linked Supabase CLI and the existing admin editorial
RPCs. Its default mode exercises the entire publication workflow and rolls back.
`--apply` publishes the reviewed revisions and creates **MATHS 201: Complete
topics mock**, with 40 questions, 60 minutes, and all 101 questions in its pool.
Personal quizzes select these questions through the existing topic pool.

Import is atomic and guarded by a transaction advisory lock, exact lesson
matching, occupied-slot checks and an audited content fingerprint. Repeating
the same import is a no-op; changed content or partial pre-existing keys require
an explicit correction. Existing assessments and question versions are retained.
Every new version goes through the normal approve/publish RPCs.

Validation checks source coverage, unique keys/options, answer labels, usage,
topic presence, published answer keys, all 101 personal-quiz memberships and
mock attachment. All 330 explicit TeX expressions were rendered successfully
using the application's KaTeX configuration before publication.
