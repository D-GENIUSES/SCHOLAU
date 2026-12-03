import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import http from 'node:http';

const runtime = createRequire(resolve(process.env.LECTURER_TEST_RUNTIME ?? '../.legal-test-runtime', 'package.json'));
const web = createRequire(resolve('apps/web/package.json'));
const { chromium } = runtime('playwright');
const { webpack } = web('next/dist/compiled/webpack/webpack');
const dir = resolve('.lecturer-verification/product-tour');
await mkdir(dir, { recursive: true });
await writeFile(resolve(dir, 'loader.cjs'), `const ts=require(${JSON.stringify(web.resolve('typescript'))});module.exports=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;`);
await writeFile(resolve(dir, 'navigation.ts'), `export function useRouter(){return {replace:path=>history.replaceState(null,'',path)}}`);
await writeFile(resolve(dir, 'supabase.ts'), `export const getBrowserSupabase=()=>({rpc:async(name)=>{window.calls??=[];window.calls.push(name);const params=new URLSearchParams(location.search);return {error:null,data:name==='get_product_tour_v1'?{completed:params.has('existing'),profile_ready:!params.has('profile-pending')}:{completed:true}}}});`);
await writeFile(resolve(dir, 'entry.tsx'), `import React from'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{ProductTour}from'@/components/onboarding/product-tour';function App(){const[ready,setReady]=React.useState(!location.search.includes('not-ready'));return <QueryClientProvider client={React.useMemo(()=>new QueryClient(),[])}><button onClick={()=>setReady(true)}>Resolve prompts</button><header data-tour="home">Hey, student</header><div data-tour={location.search.includes('empty')?undefined:'has-course'}><div data-tour="course">Your course</div><nav data-tour="practice">Flashcards · Quiz · Mock exam · Past Questions</nav></div><section id="plan-your-day" style={{marginTop:250}}>Plan your day</section><nav aria-label="Main" style={{position:'fixed',bottom:0,left:0}}><a href="/battles">Play</a></nav><ProductTour owner="test-student" ready={ready}/></QueryClientProvider>}createRoot(document.getElementById('root')).render(<App/>);`);
await writeFile(resolve(dir, 'css-loader.cjs'), `module.exports=source=>{const names=Object.fromEntries([...source.matchAll(/\\.([A-Za-z_][\\w-]*)/g)].map(m=>[m[1],m[1]]));return 'const style=document.createElement("style");style.textContent='+JSON.stringify(source)+';document.head.append(style);export default '+JSON.stringify(names)+';';}`);
await new Promise((done,reject)=>webpack({mode:'development',devtool:false,entry:resolve(dir,'entry.tsx'),output:{path:dir,filename:'bundle.js'},resolve:{extensions:['.tsx','.ts','.js','.mjs'],modules:[resolve('apps/web/node_modules'),'node_modules'],alias:{'next/navigation':resolve(dir,'navigation.ts'),'@/lib/supabase/browser':resolve(dir,'supabase.ts'),'@':resolve('apps/web')}},module:{rules:[{test:/\.css$/,use:[resolve(dir,'css-loader.cjs')]},{test:/\.tsx?$/,use:[resolve(dir,'loader.cjs')]}]}},(error,stats)=>error?reject(error):stats.hasErrors()?reject(Error(stats.toString({all:false,errors:true}))):done()));
const css = readdirSync('apps/web/.next/static',{recursive:true}).filter(n=>n.endsWith('.css')).map(n=>readFileSync(resolve('apps/web/.next/static',n),'utf8')).join('\n');
const server=http.createServer(async(req,res)=>{
  if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(await readFile(resolve(dir,'bundle.js')));return;}
  res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}body{margin:0;padding:24px}header,nav,section{padding:12px}</style><div id="root"></div><script src="/bundle.js"></script></html>`);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[];
const page=await browser.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
const url=`http://127.0.0.1:${server.address().port}`;
const tour=page.getByRole('region',{name:'Quick tour'});
async function reset(query='') {await page.goto(url+query);await page.evaluate(()=>localStorage.clear());await page.reload();}
try {
  await reset('?not-ready');
  assert.equal(await tour.count(),0);
  await page.getByRole('button',{name:'Resolve prompts'}).click();
  await page.getByRole('heading',{name:'Welcome to ScholAu'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Back',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByRole('heading',{name:'Start with a course'}).waitFor();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('heading',{name:'Welcome to ScholAu'}).waitFor();
  for(const width of [320,768,1440]) {
    await page.setViewportSize({width,height:740});
    const bounds=await tour.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.width<=300);
    await page.screenshot({path:resolve(dir,`tour-${width}.png`)});
  }
  for(let n=0;n<4;n++)await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByRole('heading',{name:'Learn through play'}).waitFor();
  await page.getByRole('button',{name:'Start studying',exact:true}).click();
  assert.equal(await tour.count(),0);
  assert.ok((await page.evaluate(()=>window.calls)).includes('complete_product_tour_v1'));
  await page.reload();await page.getByRole('button',{name:'Resolve prompts'}).waitFor();assert.equal(await tour.count(),0);
  await reset('?existing');await page.getByRole('button',{name:'Resolve prompts'}).waitFor();assert.equal(await tour.count(),0);
  await reset('?existing&tour=1');await tour.waitFor();await page.getByRole('button',{name:'Skip',exact:true}).click();assert.equal(await tour.count(),0);
  await reset('?profile-pending');await page.getByRole('button',{name:'Resolve prompts'}).waitFor();assert.equal(await tour.count(),0);
  await reset('?empty');await tour.waitFor();await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByText('Tap Browse courses to choose your courses and start learning.').waitFor();
  await tour.press('Escape');assert.equal(await tour.count(),0);
  assert.deepEqual(errors,[]);
  console.log('Product tour browser: navigation, completion, skip, Escape, replay, account gating, empty courses and 320/768/1440px layouts passed.');
} finally {await browser.close();await new Promise(done=>server.close(done));}
