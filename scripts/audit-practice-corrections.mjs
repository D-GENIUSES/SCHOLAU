import { practiceContent } from './lib/practice-content.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const {entries}=practiceContent();
const report={total:entries.length,complete:entries.filter(e=>e.complete).length,
  missing:entries.filter(e=>!e.complete).map(e=>({file:e.path,key:e.key,options:e.options.length,hasAnswerKey:e.correct!=null}))};
mkdirSync('output/practice-corrections',{recursive:true});
writeFileSync('output/practice-corrections/coverage.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total:report.total,complete:report.complete,missing:report.missing.length,unknownAnswerKeys:report.missing.filter(e=>!e.hasAnswerKey).length}));
if(process.argv.includes('--require-complete') && report.missing.length) process.exitCode=1;
