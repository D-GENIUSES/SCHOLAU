import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createArrowPathLevels} from './arrow-path-levels.mjs';
const runtime=createRequire(path.resolve(process.env.PLAY_TEST_RUNTIME??'C:/Users/DELL/AppData/Local/Temp/scholau-play-test-runtime','package.json'));
const {chromium}=runtime('playwright');
const pairs=[...fs.readFileSync('supabase/migrations/20261130000100_play_puzzles.sql','utf8').matchAll(/\('([^']+)','pairs',(\d+),1,(\d+),'(\[[^']+\])'::jsonb\)/g)].slice(0,2).map(m=>({id:m[1],game:'pairs',ordinal:+m[2],version:1,width:+m[3],cells:JSON.parse(m[4])}));
const levels=[...createArrowPathLevels(true).slice(0,3),...pairs];
const runs=new Map();const progress=new Map();
let localDate="2026-12-03", days=1;
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('scholau.launch.session','active'));
 await page.route('**/__play-fixture/*',async route=>{
  const action=route.request().url().split('/').at(-1);
  if(action==='library')return route.fulfill({json:{levels,runs:[...runs.values()],progress:[...progress.values()]}});
  if(action==='home')return route.fulfill({json:{streak:{current:days,longest:days,active_today:true,local_date:localDate}}});
  const a=route.request().postDataJSON();const l=levels.find(l=>l.id===a.levelId);
  const completed=l.game==='pairs'?new Set(a.moves).size===l.cells.length:a.moves.length===l.cells.length;
  const run={id:a.id,level_id:a.levelId,moves:a.moves,completed};runs.set(l.id,run);
  if(completed)progress.set(l.id,{level_id:l.id,best_moves:a.moves.length});
  return route.fulfill({json:run});
 });
 const origin=process.env.PLAY_TEST_ORIGIN??'http://localhost:3100';
 await page.goto(`${origin}/design-preview/play?game=pairs`,{waitUntil:'networkidle',timeout:120000});
 const closeStreak=async()=>{
  await page.locator('.streak-celebration').waitFor();
  const gotIt=page.getByRole('button',{name:'Got it',exact:true});await gotIt.waitFor();
  await page.waitForFunction(()=>!document.querySelector('.streak-celebration button')?.disabled);
  assert.equal(await page.locator('.streak-big-count').innerText(),String(days));
  await gotIt.click();await page.locator('.streak-celebration').waitFor({state:'detached'});
 };
 for(const l of pairs){
  for(const value of new Set(l.cells)){
   for(const i of l.cells.flatMap((v,i)=>v===value?[i]:[]))await page.locator('.puzzle-cell').nth(i).click();
   await page.waitForTimeout(780);
  }
  if(l===pairs[0]) await closeStreak();
  else {
   await page.waitForTimeout(1000);
   assert.equal(await page.locator('.streak-celebration').count(),0,'second level does not repeat the daily animation');
  }
  if(l===pairs[0])await page.getByRole('button',{name:'Next level',exact:true}).click();
 }
 await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(1000);
 assert.equal(await page.locator('.streak-celebration').count(),0,'reopening saved results does not repeat an animation');
 await page.goto(`${origin}/design-preview/play?game=arrows`,{waitUntil:'networkidle'});
 const arrow=levels.find(l=>l.game==='arrows');
 for(let i=arrow.cells.length-1;i>=0;i--)await page.getByRole('button',{name:`Arrow ${i+1}`,exact:true}).press('Enter');
 await page.locator('.arrow-win[open]').waitFor();
 assert.equal(await page.locator('.streak-celebration').count(),0,'native game result is shown first');
 await page.waitForTimeout(1500);
 assert.equal(await page.locator('.streak-celebration').count(),0,'switching games does not repeat the daily animation');
 localDate='2026-12-04';days=2;
 await page.getByRole('button',{name:'Next level',exact:true}).click();
 const nextArrow=levels.filter(l=>l.game==='arrows')[1];
 for(let i=nextArrow.cells.length-1;i>=0;i--)await page.getByRole('button',{name:`Arrow ${i+1}`,exact:true}).press('Enter');
 await closeStreak();
 await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(1000);
 assert.equal(await page.locator('.streak-celebration').count(),0,'the next day also celebrates only once');
 assert.deepEqual(errors,[]);
 console.log('PASS: only the first activity animates; later levels, reloads and switching games stay quiet; the next day celebrates once again.');
} finally {await browser.close();}
