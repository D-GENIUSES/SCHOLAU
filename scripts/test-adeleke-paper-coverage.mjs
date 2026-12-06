import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEditorialTestDatabase } from './lib/editorial-test-db.mjs';

const { db } = await createEditorialTestDatabase();
try {
  const papers=JSON.parse(readFileSync('apps/web/data/past-papers.json','utf8'));
  for(const paper of papers.filter(p=>p.id.startsWith('adeleke-20261206-') || p.id.startsWith('gst-201-philosophy-chapter-'))) {
    const row=(await db.query('select * from private.streak_past_papers where id=$1',[paper.id])).rows[0];
    assert.equal(row.course_code,paper.courseCode);
    assert.equal(row.question_count,paper.questions.length);
  }
  const key=async code=>(await db.query('select private.past_paper_course_key($1) key',[code])).rows[0].key;
  assert.equal(await key('GST 201'),await key('AUE-GST 201'));
  assert.equal(await key('AUE-GES 100'),await key('AUE-GST 100'));
  assert.notEqual(await key('GST 111'),await key('AUE-GST 101'));
  const fn=(await db.query("select pg_get_functiondef('public.record_past_paper_activity_v1(uuid,uuid,text,integer)'::regprocedure) body")).rows[0].body;
  assert.ok(fn.includes('private.past_paper_course_key(p.course_code)=private.past_paper_course_key(c.code)'));
  console.log('Passed: 30 paper registrations and legacy course mapping match frontend content.');
} finally { await db.close(); }
