import { readFileSync, writeFileSync } from 'node:fs';

/** Only active web catalogues, not historical migrations or lecturer quiz content. */
export function practiceContent() {
  const files = new Map();
  const entries = [];
  function read(path) { const doc=JSON.parse(readFileSync(path,'utf8')); files.set(path,doc); return doc; }
  function add(path,key,question,options,correct,explanation,context='') {
    if (!options?.length) return;
    entries.push({path,key,question,options,correct,explanation,context,
      complete: options.every(o=>typeof question.option_explanations?.[o.id]==='string' && question.option_explanations[o.id].trim()),
      prompt:question.prompt ?? question.question});
  }
  const papersPath='apps/web/data/past-papers.json';
  for(const paper of read(papersPath)) for(const [i,q] of paper.questions.entries())
    add(papersPath,`${paper.id}:${i}`,q,q.options?.map((body,i)=>({id:String(i),body})),q.correct==null?null:String(q.correct),q.solution?.text ?? '',paper.courseCode);
  for(const path of ['apps/web/components/guest/starter-questions.json','apps/web/components/guest/material-questions.json','apps/web/components/guest/university-samples.json'])
    for(const q of read(path)) add(path,q.id,q,q.options.map((body,i)=>({id:String(i),body})),String(q.correct),q.explanation,q.courseCode);
  const catalogPath='apps/web/lib/public-courses/catalog.json';
  for(const course of read(catalogPath).courses) for(const topic of course.topics) {
    for(const q of topic.questions) add(catalogPath,q.logical_question_key,q,q.options?.map(o=>({id:o.label,body:o.body})),q.correct_option,q.explanation,`${course.code}: ${topic.title}`);
    for(const lesson of topic.lessons) for(const [i,q] of lesson.blocks.entries()) if(q.type==='checkpoint')
      add(catalogPath,`${course.slug}:${topic.slug}:${lesson.slug}:${i}`,q,q.options.map((body,i)=>({id:String(i),body})),String(q.correct_index),q.explanation,JSON.stringify(lesson.blocks.filter(b=>b.type!=='checkpoint')));
  }
  return {files,entries,save(){for(const [path,doc] of files) writeFileSync(path,JSON.stringify(doc,null,2)+'\n');}};
}
