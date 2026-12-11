import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
const runtime=createRequire(resolve('../.legal-test-runtime/package.json'));
const web=createRequire(resolve('apps/web/package.json'));
const {chromium}=runtime('playwright');
const {webpack}=web('next/dist/compiled/webpack/webpack');
const dir=resolve('output/practice-corrections/browser');await mkdir(dir,{recursive:true});
await writeFile(resolve(dir,'loader.cjs'),`const ts=require(${JSON.stringify(web.resolve('typescript'))});module.exports=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;`);
await writeFile(resolve(dir,'api.ts'),`export function useScholauApi(){return {resolvePracticeNotes:async(refs)=>({notes:refs.filter(r=>r.section_id==='section-1').map(r=>({...r,lesson_title:'Addition',section_title:'Adding two numbers'}))})}}`);
await writeFile(resolve(dir,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{PracticeCorrection}from'@/components/attempt/practice-correction';
const params=new URLSearchParams(location.search),mode=params.get('mode');const options=[{id:'b',body:'5'},{id:'a',body:'4'},{id:'c',body:'6'},{id:'d',body:'8'}];
const correction={explanation:'Add the two pairs: \\(2 + 2 = 4\\).',option_explanations:{a:'Two pairs contain four objects.',b:'Five would require one extra object beyond the two pairs.',c:'Six is the sum of two and four, rather than two and two.',d:'Eight is twice the total of the two pairs. '+('A long explanation must wrap within the correction card. '.repeat(12))},note_references:mode==='notes'?[{lesson_id:'lesson',lesson_version_id:'version',section_id:'section-1'}]:mode==='stale'?[{lesson_id:'lesson',lesson_version_id:'version',section_id:'missing'}]:[]};
createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><PracticeCorrection correction={mode==='legacy'?{explanation:'Existing overall explanation.'}:correction} options={mode==='written'?[]:options} correctOptionId="a" selectedOptionId={mode==='skipped'?null:mode==='correct'?'a':'b'} showUnanswered={mode==='skipped'}/></QueryClientProvider>);`);
await new Promise((done,reject)=>webpack({mode:'development',devtool:false,entry:resolve(dir,'entry.tsx'),output:{path:dir,filename:'bundle.js'},resolve:{extensions:['.tsx','.ts','.js','.mjs'],modules:[resolve('apps/web/node_modules'),'node_modules'],alias:{'@scholau/api/react':resolve(dir,'api.ts'),'@':resolve('apps/web')}},module:{rules:[{test:/\.tsx?$/,use:[resolve(dir,'loader.cjs')]}]}},(error,stats)=>error?reject(error):stats.hasErrors()?reject(Error(stats.toString({all:false,errors:true}))):done()));
const css=readdirSync('apps/web/.next/static',{recursive:true}).filter(n=>n.endsWith('.css')).map(n=>readFileSync(resolve('apps/web/.next/static',n),'utf8')).join('\n');
const server=http.createServer(async(req,res)=>{if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(await readFile(resolve(dir,'bundle.js')));}else if(req.url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css);}else{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body><main style="max-width:760px;margin:auto;padding:16px"><div id="root"></div></main><script src="/bundle.js"></script></body></html>');}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=`http://127.0.0.1:${server.address().port}`;
  for(const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:1000});await page.goto(url+'?mode=notes');
    await page.getByRole('link',{name:/Read more in course notes/}).waitFor();
    const list=page.getByRole('list',{name:'Explanation for each option'});
    assert.equal(await list.getByRole('listitem').count(),4);
    assert.match(await list.getByRole('listitem').first().innerText(),/^A\. 5/);
    assert.match(await list.getByRole('listitem').nth(1).innerText(),/Correct option/);
    assert.match(await list.getByRole('listitem').first().innerText(),/Your answer/);
    const link=page.getByRole('link',{name:/Read more in course notes/});
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await link.getAttribute('href'),'/study/lessons/lesson?version=version&section=section-1#section-1');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
    await page.screenshot({path:resolve(dir,`correction-${width}.png`),fullPage:true});
  }
  for(const mode of ['correct','skipped','stale','legacy','written']) {
    await page.goto(url+'?mode='+mode);
    if(mode==='skipped') await page.getByText('Not answered',{exact:true}).waitFor();
    if(mode==='legacy'||mode==='written') assert.equal(await page.getByRole('list',{name:'Explanation for each option'}).count(),0);
    assert.equal(await page.getByRole('link',{name:/Read more in course notes/}).count(),0);
    assert.ok(!/missing notes|notes unavailable|not yet linked/i.test(await page.locator('body').innerText()));
  }
  assert.deepEqual(errors,[]);console.log('PASS: correction UI at 320/390/768/1440px, shuffled option IDs, all-option visibility, selection labels, skipped/written/legacy answers, note targets and silent omissions.');
} finally {await browser.close();await new Promise(done=>server.close(done));}
