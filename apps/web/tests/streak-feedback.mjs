import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const storage=new Map();
const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value))};
function load(file,modules={}) {
 const exports={};
 const output=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(output,{exports,localStorage,console,require:name=>{assert.ok(modules[name],name);return modules[name];}});
 return exports;
}
const eligibility=load('lib/streak-celebration.ts');
const bus=load('lib/streak-celebration-bus.ts',{'./streak-celebration':eligibility});
const helpers=load('lib/emit-streak-celebration.ts',{'@/lib/streak-celebration-bus':bus});
const streak={current:2,longest:2,active_today:true,local_date:'2026-12-03'};
assert.equal(eligibility.shouldCelebrateStreak({already_completed:false,streak}),true);
assert.equal(eligibility.shouldCelebrateStreak({already_completed:true,streak}),false);
assert.equal(eligibility.shouldCelebrateStreak({already_completed:false,streak:{...streak,current:0}}),false);
const events=[];const stop=bus.subscribeStreakCelebration(payload=>events.push(payload));
for(const activity of ['lesson:one','attempt:quiz','attempt:mock','battle:one','puzzle:arrows','puzzle:pairs','past-paper:one']) {
 helpers.emitStreakCelebrationForActivity('user',streak,streak,activity);
 helpers.emitStreakCelebrationForActivity('user',streak,streak,activity);
}
assert.equal(events.length,7,'each different completion celebrates on the same day, retries do not');
assert.ok(events.every(e=>e.days===2&&e.previousDays===2),'same-day activities never invent an extra streak day');
helpers.emitStreakCelebrationForActivity('user',streak,{...streak,active_today:false},'attempt:empty');
assert.equal(events.length,7);
const reloaded=load('lib/streak-celebration.ts');
assert.equal(reloaded.streakCelebrationAlreadyShown('user',streak.local_date,'puzzle:arrows'),true,'reload keeps completion deduplication');
assert.equal(reloaded.streakCelebrationAlreadyShown('another-user',streak.local_date,'puzzle:arrows'),false);
assert.equal(reloaded.streakCelebrationAlreadyShown('user','2026-12-04','puzzle:arrows'),false);
localStorage.getItem=()=>{throw new Error('blocked');};localStorage.setItem=()=>{throw new Error('blocked');};
helpers.emitStreakCelebrationForActivity('blocked-user',streak,streak,'attempt:one');
helpers.emitStreakCelebrationForActivity('blocked-user',streak,streak,'attempt:one');
assert.equal(events.length,8,'memory fallback still prevents duplicate animations');
stop();
console.log('PASS: every activity celebrates, same-day day count stays correct, retries/reloads and blocked storage deduplicate per user.');
