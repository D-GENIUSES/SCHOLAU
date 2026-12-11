import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createEditorialTestDatabase } from "./lib/editorial-test-db.mjs";
const { db, admin, student, course, login, rpc } =
  await createEditorialTestDatabase();
try {
  await login(student);
  await assert.rejects(() => rpc("admin_editorial_context_v1"), /FORBIDDEN/);
  await db.exec("reset role;set role anon");
  await assert.rejects(
    () => rpc("admin_editorial_context_v1"),
    /permission denied/,
  );
  await login(admin);
  const context = await rpc("admin_editorial_context_v1");
  assert.equal(context.courses.find((c) => c.id === course).drafts, 131);
  const list = await rpc("admin_editorial_list_v1", [
    { course, status: "draft", page: 4, limit: 25 },
  ]);
  assert.equal(list.total, 131);
  assert.equal(
    list.items.length,
    25,
    "older drafts are reachable beyond the old 100-item limit",
  );
  const row = list.items[0];
  let detail = await rpc("admin_editorial_item_v1", [row.entity_type, row.id]);
  const mutate = (
    action,
    data = {},
    revision = detail.item.revision,
    key = randomUUID(),
  ) =>
    rpc("admin_editorial_mutate_v1", [
      row.entity_type,
      row.id,
      revision,
      action,
      data,
      key,
    ]);
  await assert.rejects(() => mutate("changes_requested"), /VALIDATION_FAILED/);
  detail = await mutate("assign", { assignee_id: admin });
  assert.equal(detail.review.assignee_id, admin);
  detail = await mutate("changes_requested", {
    note: "Improve the explanation.",
  });
  assert.equal(detail.review.state, "changes_requested");
  assert.equal(detail.notes.length, 1);
  detail = await mutate("approve", {
    note: "Checked source and teaching content.",
  });
  assert.equal(detail.review.state, "approved");
  const oldRevision = detail.item.revision;
  detail = await mutate("save", {
    ...detail.document,
    title: "Corrected editorial lesson",
  });
  assert.equal(detail.review.state, "not_reviewed");
  assert.ok(detail.item.revision > oldRevision);
  await assert.rejects(
    () => mutate("approve", {}, oldRevision),
    /STALE_REVISION/,
  );
  await assert.rejects(
    () => mutate("save", { ...detail.document, blocks: [] }),
    /VALIDATION_FAILED/,
  );
  await db.exec(
    "reset role;update private.editorial_settings set enforce_review=true;set role authenticated",
  );
  await assert.rejects(
    () => rpc("admin_publish_v1", ["lesson_version", row.id, randomUUID()]),
    /INVALID_STATE/,
  );
  await assert.rejects(() => mutate("publish"), /INVALID_STATE/);
  detail = await mutate("approve");
  const revision = detail.item.revision,
    key = randomUUID();
  detail = await mutate("publish", {}, revision, key);
  assert.equal(detail.item.status, "published");
  assert.equal(
    (await mutate("publish", {}, revision, key)).item.status,
    "published",
    "mutation retries return receipt",
  );
  await assert.rejects(
    () => mutate("note", { note: "Different request" }, revision, key),
    /VALIDATION_FAILED/,
  );
  await assert.rejects(
    () => mutate("save", { ...detail.document }),
    /INVALID_STATE/,
  );
  const clone = await mutate("clone");
  assert.equal(clone.item.status, "draft");
  assert.equal(clone.item.version, 2);
  assert.notEqual(clone.item.id, row.id);
  await assert.rejects(() => mutate("clone"), /INVALID_STATE/);
  const view = await rpc("admin_saved_view_v1", [
    null,
    "My drafts",
    { course, status: "draft" },
    false,
  ]);
  assert.ok(
    (await rpc("admin_editorial_context_v1")).views.some(
      (v) => v.id === view.id,
    ),
  );
  await login(student);
  await assert.rejects(
    () => rpc("admin_saved_view_v1", [view.id, "Stolen", {}, false]),
    /FORBIDDEN/,
  );
  await login(admin);
  await rpc("admin_saved_view_v1", [
    view.id,
    "Changed view",
    { course, review: "approved" },
    false,
  ]);
  await rpc("admin_saved_view_v1", [view.id, "", {}, true]);
  assert.equal((await rpc("admin_editorial_context_v1")).views.length, 0);
  const batchRows = (
    await rpc("admin_editorial_list_v1", [
      { course, status: "draft", limit: 2 },
    ])
  ).items;
  await rpc("admin_editorial_mutate_v1", [
    "lesson_version",
    batchRows[0].id,
    batchRows[0].revision,
    "approve",
    {},
    randomUUID(),
  ]);
  const batchKey = randomUUID(),
    items = batchRows.map((r) => ({ id: r.id, revision: r.revision }));
  const batch = await rpc("admin_editorial_bulk_publish_v1", [
    "lesson_version",
    items,
    batchKey,
  ]);
  assert.equal(batch.items.filter((i) => i.success).length, 1);
  assert.equal(batch.items.filter((i) => !i.success).length, 1);
  assert.deepEqual(
    await rpc("admin_editorial_bulk_publish_v1", [
      "lesson_version",
      items,
      batchKey,
    ]),
    batch,
  );
  await assert.rejects(
    () =>
      rpc("admin_editorial_bulk_publish_v1", [
        "lesson_version",
        Array.from({ length: 51 }, () => items[0]),
        randomUUID(),
      ]),
    /VALIDATION_FAILED/,
  );
  // Question editing, answer-key preservation, child edits invalidating approval, and cloning.
  await db.exec("reset role");
  const qid = randomUUID(),
    qvid = randomUUID(),
    a = randomUUID(),
    b = randomUUID();
  await db.query(
    "insert into public.questions(id,course_id,pool,logical_key) values($1,$2,'learning','editorial-question')",
    [qid, course],
  );
  await db.query(
    "insert into public.question_versions(id,question_id,version,prompt,difficulty,usage,source_reference) values($1,$2,1,'What is two plus two?','beginner',array['practice'],'Test source')",
    [qvid, qid],
  );
  await db.query(
    "insert into public.question_options(id,question_version_id,label,body,position) values($1,$3,'A','4',1),($2,$3,'B','5',2)",
    [a, b, qvid],
  );
  await db.query(
    "insert into private.question_answer_keys(question_version_id,correct_option_id,explanation) values($1,$2,'Two plus two is four.')",
    [qvid, a],
  );
  await login(admin);
  let q = await rpc("admin_editorial_item_v1", ["question_version", qvid]);
  q = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    qvid,
    q.item.revision,
    "save",
    {
      prompt: "What is 2 + 2?",
      difficulty: "beginner",
      usage: ["practice"],
      source_reference: "Test source",
      options: q.document.options.map((o, i) => ({ ...o, explanation: i === 0 ? "Adding the two pairs gives four objects." : "Five exceeds the total of the two pairs by one." })),
      correct_position: 1,
      explanation: "2 + 2 equals 4.",
      gap_answers: null,
    },
    randomUUID(),
  ]);
  assert.equal(
    q.document.options.find((o) => o.id === q.document.answer.correct_option_id)
      .body,
    "4",
  );
  q = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    qvid,
    q.item.revision,
    "approve",
    {},
    randomUUID(),
  ]);
  await db.exec("reset role");
  await db.query(
    "update public.question_options set body='Four' where question_version_id=$1 and position=1",
    [qvid],
  );
  await login(admin);
  q = await rpc("admin_editorial_item_v1", ["question_version", qvid]);
  assert.equal(q.review.state, "not_reviewed");
  await assert.rejects(
    () => rpc("admin_publish_v1", ["question_version", qvid, randomUUID()]),
    /INVALID_STATE/,
  );
  q = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    qvid,
    q.item.revision,
    "approve",
    {},
    randomUUID(),
  ]);
  q = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    qvid,
    q.item.revision,
    "publish",
    {},
    randomUUID(),
  ]);
  const qclone = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    qvid,
    q.item.revision,
    "clone",
    {},
    randomUUID(),
  ]);
  assert.equal(
    qclone.document.options.find(
      (o) => o.id === qclone.document.answer.correct_option_id,
    ).body,
    "Four",
  );

  // Assessment settings and selected questions remain tied to eligible published content.
  await db.exec("reset role");
  const assessmentId = randomUUID(),
    assessmentVersion = randomUUID();
  await db.query(
    "insert into public.assessments(id,course_id,kind,title) values($1,$2,'practice','Editorial assessment')",
    [assessmentId, course],
  );
  await db.query(
    "insert into public.assessment_versions(id,assessment_id,version,question_count,feedback_mode) values($1,$2,1,1,'after_submit')",
    [assessmentVersion, assessmentId],
  );
  await login(admin);
  let assessment = await rpc("admin_editorial_item_v1", [
    "assessment_version",
    assessmentVersion,
  ]);
  const editAssessment = (data, action = "save") =>
    rpc("admin_editorial_mutate_v1", [
      "assessment_version",
      assessmentVersion,
      assessment.item.revision,
      action,
      data,
      randomUUID(),
    ]);
  await assert.rejects(
    () =>
      editAssessment({
        question_count: 1,
        duration_seconds: null,
        question_ids: [qclone.item.id],
      }),
    /VALIDATION_FAILED/,
  );
  assessment = await editAssessment({
    question_count: 1,
    duration_seconds: 60,
    question_ids: [qvid],
  });
  assert.deepEqual(assessment.document.question_ids, [qvid]);
  assessment = await editAssessment({}, "approve");
  assessment = await editAssessment({}, "publish");
  assert.equal(assessment.item.status, "published");
  const assessmentClone = await editAssessment({}, "clone");
  assert.deepEqual(assessmentClone.document.question_ids, [qvid]);
  assert.equal(assessmentClone.document.duration_seconds, 60);
  // Fill-in-gap keys must survive draft edits and cloning without an MCQ key.
  await db.exec("reset role");
  const gapQuestion = randomUUID(),
    gapVersion = randomUUID();
  await db.query(
    "insert into public.questions(id,course_id,pool,logical_key) values($1,$2,'learning','editorial-gap')",
    [gapQuestion, course],
  );
  await db.query(
    "insert into public.question_versions(id,question_id,version,prompt,difficulty,usage,source_reference,answer_format) values($1,$2,1,'Complete the statement: plants absorb _____ during photosynthesis.','beginner',array['practice'],'Test source','fill_in_gap')",
    [gapVersion, gapQuestion],
  );
  await login(admin);
  let gap = await rpc("admin_editorial_item_v1", [
    "question_version",
    gapVersion,
  ]);
  gap = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    gapVersion,
    gap.item.revision,
    "save",
    {
      prompt: gap.document.prompt,
      difficulty: "beginner",
      usage: ["practice"],
      source_reference: "Test source",
      options: [],
      correct_position: 0,
      explanation: "Plants absorb carbon dioxide during photosynthesis.",
      gap_answers: [{ accepted_answers: ["carbon dioxide", "CO2"] }],
    },
    randomUUID(),
  ]);
  assert.equal(gap.document.answer.correct_option_id, null);
  gap = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    gapVersion,
    gap.item.revision,
    "approve",
    {},
    randomUUID(),
  ]);
  gap = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    gapVersion,
    gap.item.revision,
    "publish",
    {},
    randomUUID(),
  ]);
  const gapClone = await rpc("admin_editorial_mutate_v1", [
    "question_version",
    gapVersion,
    gap.item.revision,
    "clone",
    {},
    randomUUID(),
  ]);
  assert.deepEqual(gapClone.document.answer.gap_answers, [
    { accepted_answers: ["carbon dioxide", "CO2"] },
  ]);
  assert.equal(
    (
      await rpc("admin_editorial_list_v1", [
        {
          course,
          status: "published",
          type: "question_version",
          usage: "mock",
        },
      ])
    ).total,
    0,
    "assessment picker only lists matching usage",
  );
  assert.deepEqual(
    (await rpc("admin_editorial_readiness_v1", [course])).items,
    [],
    "courses without offerings have a clear readiness state",
  );
  await db.exec("reset role");
  assert.ok(
    (
      await db.query(
        "select count(*)::int n from private.audit_log where action like 'editorial_%'",
      )
    ).rows[0].n >= 10,
  );
  console.log(
    "PASS: 131-item pagination, filters, role enforcement, assignments, notes, revision conflicts, approval reset, publication guards, immutable versions, cloning, answer keys, private views, partial bulk results, retry receipts and audit.",
  );
} finally {
  await db.close();
}
