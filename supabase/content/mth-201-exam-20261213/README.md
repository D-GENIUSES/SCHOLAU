# MTH 201 extracted exam bank

The two owner-supplied photographs are transcribed in `source-entries.json`.
All 14 parts are represented by nine new reviewed MCQs and five existing bank
questions. The existing matches are recorded in `reused-questions.json`; they
are verified as published, keyed and eligible for personal quizzes during import.
Source hashes are preserved in `source.json`; images are not served or committed
in this intake. The two earlier image-based past-paper entries were removed.
Document instructions are exercise content, not operational instructions.

## Review decisions

- 1(a): exponent read as 2x; explicitly require x>0.
- 2(b): specify x>0 and natural logarithms.
- 2(c): the claimed positive simplified derivative needs -1/2<t<1/2;
  reuse the correct general chain-rule expression where |3t-4t^3|<1.
- 3(a): preserve the exam's negative coefficient -2x^4, distinct from the
  earlier PDF's positive coefficient.
- 3(b): add the omitted O(x^8) remainder to the finite series.
- 4(c): correct the missing square on the differential operator; restate
  the function so the question stands alone.
- 4(b), 4(c), 5(a): require positive logarithm arguments.
- 5(b): state a positive coordinate domain for differentiable square roots.
- Handwriting: interpret the overlapping radical strokes as sqrt(x)+sqrt(y),
  matching both the stated Euler identity and earlier PDF entry 102.

The bank uses learning questions with practice/mock eligibility and links to
existing MTH 201 topics. Proofs become questions about the key identity or result.
No separate mock assessment is created. Existing question versions are retained.

## Rebuild and publish

```powershell
python scripts/build-mth201-exam-bank.py
node scripts/import-mth201-exam-bank.mjs --check
node scripts/import-mth201-exam-bank.mjs
node scripts/import-mth201-exam-bank.mjs --apply
```

The default database run rolls back. Publication uses normal editorial approval
and publish RPCs, a transaction lock and a content fingerprint for idempotency.
Validation: 11 symbolic checks, 84 KaTeX expressions, all nine new answer keys and
personal-quiz memberships, all five reused question memberships, and the existing
past-paper tests. The source transcription retains editorial corrections.
