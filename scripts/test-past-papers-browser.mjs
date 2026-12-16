import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import http from "node:http";

const runtime = createRequire(resolve(process.env.LECTURER_TEST_RUNTIME ?? "../.legal-test-runtime", "package.json"));
const web = createRequire(resolve("apps/web/package.json"));
const { chromium } = runtime("playwright");
const { webpack } = web("next/dist/compiled/webpack/webpack");
const dir = resolve(".lecturer-verification/past-papers");
await mkdir(dir, { recursive: true });
const profile = {id:"86000000-0000-4000-8000-000000000001"};
const data = {
  get_my_profile_v1: profile,
  resolve_practice_notes_v1: {notes:[]},
  record_past_paper_activity_v2: { streak: { current: 1, longest: 1 } },
  get_home_summary_v1: { streak: { current: 1, longest: 1 } },
  get_course_overview_v1: {offering_id:"course-1",course:{code:"CSC 309"}},
};
await writeFile(resolve(dir, "loader.cjs"), `const ts=require(${JSON.stringify(web.resolve("typescript"))});module.exports=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;`);
await writeFile(resolve(dir, "link.tsx"), `export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}`);
await writeFile(resolve(dir, "navigation.ts"), `import {useSyncExternalStore} from "react"; export function useSearchParams(){const value=useSyncExternalStore(cb=>{window.addEventListener('popstate',cb);return()=>window.removeEventListener('popstate',cb)},()=>location.search);return new URLSearchParams(value)};export function usePathname(){return location.pathname};export function useParams(){return {offeringId:"course-1",paperId:new URLSearchParams(location.search).get("paperId")||"computing-20261130-csc-309-midsemester-2025"}};export function useRouter(){return {push:path=>{window.lastRoute=path;history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{},replace:()=>{}}}`);
await writeFile(resolve(dir, "image.tsx"), `export default function Image({unoptimized,priority,fill,...props}){return <img {...props}/>}`);
await writeFile(resolve(dir, "supabase.ts"), `export const client={auth:{signOut:async()=>({error:null})},rpc:async(name,args)=>{const res=await fetch('/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args,empty:location.search.includes('empty')})});return res.json()}};export const getBrowserSupabase=()=>client;`);
await writeFile(resolve(dir, "entry.tsx"), `import React from'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{createScholauApi}from'@scholau/api';import{ScholauApiProvider}from'@scholau/api/react';import{PastQuestionBank}from'@/components/admin/past-question-bank';import PaperPage from'@/app/(student)/study/courses/[offeringId]/past-questions/[paperId]/page';import PapersPage from'@/app/(student)/study/courses/[offeringId]/past-questions/page';import{client}from'./supabase';const api=createScholauApi(client);const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});createRoot(document.getElementById('root')).render(<QueryClientProvider client={qc}><ScholauApiProvider api={api}>{location.pathname==="/admin/past-questions"?<PastQuestionBank/>:location.pathname==="/papers"?<PapersPage/>:<PaperPage/>}</ScholauApiProvider></QueryClientProvider>);`);
await writeFile(resolve(dir,"css-loader.cjs"), `module.exports=function(source){const prefix=require('node:crypto').createHash('sha1').update(this.resourcePath).digest('hex').slice(0,8);const names=Object.fromEntries([...source.matchAll(/\\.([A-Za-z_][\\w-]*)/g)].map(m=>[m[1],'c'+prefix+'_'+m[1]]));const scoped=source.replace(/\\.([A-Za-z_][\\w-]*)/g,(_,name)=>'.'+names[name]);return 'const style=document.createElement("style");style.textContent='+JSON.stringify(scoped)+';document.head.append(style);export default '+JSON.stringify(names)+';';}`);
await new Promise((done, reject) => webpack({ mode: "development", devtool: false, entry: resolve(dir, "entry.tsx"), output: { path: dir, filename: "bundle.js", publicPath: "/" }, resolve: { extensions: [".tsx", ".ts", ".js", ".mjs"], modules: [resolve("apps/web/node_modules"), "node_modules"], alias: { "next/link": resolve(dir, "link.tsx"), "next/navigation": resolve(dir, "navigation.ts"), "next/image": resolve(dir, "image.tsx"), "@/lib/supabase/browser": resolve(dir, "supabase.ts"), "@": resolve("apps/web") } }, module: { rules: [{test:/\.css$/,use:[resolve(dir,"css-loader.cjs")]},{ test: /\.tsx?$/, use: [resolve(dir, "loader.cjs")] }] } }, (error, stats) => error ? reject(error) : stats.hasErrors() ? reject(Error(stats.toString({ all: false, errors: true }))) : done()));
const css = readdirSync("apps/web/.next/static", { recursive: true }).filter(n => n.endsWith(".css")).map(n => readFileSync(resolve("apps/web/.next/static", n), "utf8")).join("\n");
const calls = [], errors = [];
const paperFixtures = JSON.parse(readFileSync("apps/web/data/past-papers.json", "utf8"));
const courseKey = value => { const key = value.toLowerCase().replace(/[^a-z0-9]/g, ""); return key === "gst201" ? "auegst201" : key === "aueges100" ? "auegst100" : key; };
const bankPaper={...structuredClone(paperFixtures[0]),classificationConfirmed:true,questions:paperFixtures[0].questions.map((q,i)=>({...q,id:`q${i}`}))};
const bank={universities:[{id:'u',name:'Adeleke University'}],faculties:[{id:'f',university_id:'u',name:'Science'}],departments:[{id:'d',university_id:'u',faculty_id:'f',name:'Physics'}],courses:[{id:'c',code:bankPaper.courseCode,title:'General Physics'}],offerings:[{course_id:'c',department_id:'d',university_id:'u',level_id:'l',semester_id:'s'}],levels:[{id:'l',label:'100'}],semesters:[{id:'s',name:'First semester'}],imports:[],papers:[{id:bankPaper.id,university_id:'u',course_id:'c',department_ids:[],revision:1,published_revision:1,deleted_at:null,updated_at:new Date().toISOString(),import_id:null,draft:bankPaper}]};
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/rpc") {
      let body = ""; for await (const chunk of req) body += chunk;
      const { name, args } = JSON.parse(body); calls.push(name);
      let result = structuredClone(data[name]); if(name==="get_course_overview_v1") result.course.code=new URL(req.headers.referer).searchParams.get("course")||"CSC 309";
      if(name === "list_past_papers_v1") result = paperFixtures.filter(p => courseKey(p.courseCode) === courseKey(new URL(req.headers.referer).searchParams.get("course") || "CSC 309")).map(({questions,...p}) => ({...p, questionCount:questions.length}));
      if(name === "open_past_paper_v1") result = {...paperFixtures.find(p => p.id === args.p_paper_id), revision:1};
      if(name === 'admin_past_paper_bank_v1') result=bank;
      if(name === 'admin_past_paper_history_v1') result=[];
      if(name === 'admin_mutate_past_paper_v1') {
        let row=bank.papers.find(p=>p.id===args.p_id);
        if(!row) {row={id:args.p_id,university_id:args.p_university_id,revision:0,published_revision:null,deleted_at:null,import_id:null};bank.papers.push(row);}
        assert.equal(row.revision,args.p_revision);
        row.revision++;row.course_id=args.p_course_id;row.department_ids=args.p_department_ids;row.draft=args.p_document;row.updated_at=new Date().toISOString();
        if(args.p_action==='publish')row.published_revision=row.revision;
        if(args.p_action==='delete'){row.deleted_at=new Date().toISOString();row.published_revision=null;}
        if(args.p_action==='restore'){row.deleted_at=null;row.published_revision=null;}
        result=row;
      }
      if (!result) throw Error(`Unexpected RPC: ${name}`);
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ data: result, error: null, status: 200 })); return;
    }
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.endsWith(".js")) { const file = resolve(dir, "." + url.pathname); assert.ok(file.startsWith(dir + "/") || file.startsWith(dir + "\\")); res.setHeader("Content-Type", "text/javascript"); res.end(await readFile(file)); return; }
    if (url.pathname === "/style.css") { res.setHeader("Content-Type", "text/css"); res.end(css); return; }
    if (/^\/past-papers\/intake-20261203\/[\w-]+\.webp$/.test(url.pathname)) { res.setHeader("Content-Type", "image/webp"); res.end(await readFile(resolve("apps/web/public", "." + url.pathname))); return; }
    if (url.pathname.startsWith("/avatars/")) { res.setHeader("Content-Type", "image/svg+xml"); res.end(await readFile(resolve("apps/web/public", "." + url.pathname))); return; }
    res.setHeader("Content-Type", "text/html; charset=utf-8"); res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body class="bg-surface-page text-ink"><main style="max-width:900px;margin:auto;padding:16px"><div id="root"></div></main><script src="/bundle.js"></script></body></html>`);
  } catch (error) { errors.push(error.message); res.statusCode = 500; res.end(error.message); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage(); page.setDefaultTimeout(12000); page.on("pageerror", e => errors.push(e.message));
let checks = 0; const eq = (a, b) => { assert.deepEqual(a, b); checks++; };
const url = `http://127.0.0.1:${server.address().port}`;
try {
  await page.goto(url+'/papers?course=AUE-GST%20201');
  await page.getByRole('heading',{name:'AUE-GST 201 Past Questions',exact:true}).waitFor();
  eq(await page.getByRole('link',{name:/AUE-GST 201 · Chapter/}).count(),10);
  await page.goto(url+'/?paperId=gst-201-philosophy-chapter-1&course=AUE-GST%20201');
  await page.getByRole('group',{name:'Answer options'}).waitFor(); checks++;
  await page.goto(url+'/papers?course=AUE-GES%20100');
  await page.getByRole('link',{name:/AUE-GST 100/}).waitFor(); checks++;
  await page.goto(url+'/?paperId=adeleke-20261206-acc-101-practice&course=ACC%20101');
  await page.getByText('Original introductory practice questions with explanations. These are not past university examination questions.',{exact:true}).waitFor();
  await page.getByRole('group',{name:'Answer options'}).waitFor(); checks++;
  await page.goto(url+'/papers');
  await page.getByRole('heading',{name:'2025/2026',exact:true}).waitFor();
  await page.getByRole('link',{name:/Mid-semester/}).waitFor();
  await page.getByRole('link',{name:/Sample questions/}).waitFor(); checks++;
  await page.goto(url);
  await page.getByLabel('Your answer',{exact:true}).fill('An AI system perceives, reasons, learns and acts.');
  await page.getByRole('button',{name:/^Next/}).click();
  await page.getByLabel('Your answer',{exact:true}).fill('A spam filter learns from feedback.');
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  eq(await page.getByLabel('Your answer',{exact:true}).inputValue(),'An AI system perceives, reasons, learns and acts.');
  await page.getByRole('button',{name:'End Exam',exact:true}).click();
  await page.getByRole('button',{name:'End exam',exact:true}).click();
  await page.getByText(/no automatically graded questions/).waitFor();checks++;
  await page.getByRole('button',{name:'Review answers',exact:true}).click();
  await page.getByRole('heading',{name:'Solution / marking guide',exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});
  eq(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:resolve(dir,'written-mobile.png'),fullPage:true});
  await page.goto(url+'/?paperId=computing-20261130-csc-322-test&course=CSC%20322');
  await page.getByLabel('Complete the blank',{exact:true}).fill('  objectives  ');
  await page.getByRole('button',{name:/^Next/}).click();
  await page.getByLabel('Complete the blank',{exact:true}).fill('wrong');
  await page.getByRole('button',{name:'End Exam',exact:true}).click();
  await page.getByRole('button',{name:'End exam',exact:true}).click();
  await page.getByText('1 / 5',{exact:true}).waitFor();checks++;
  await page.getByRole('button',{name:'Review answers',exact:true}).click();
  await page.getByText(/Correct.*Accepted answer/).waitFor();
  await page.goto(url+'/?paperId=computing-20261130-csc-309-practice');
  await page.getByRole('group',{name:'Answer options'}).waitFor();
  await page.locator('[role="group"] button').first().click();
  await page.getByRole('button',{name:'End Exam',exact:true}).click();
  await page.getByRole('button',{name:'End exam',exact:true}).click();
  await page.getByText('0 / 3',{exact:true}).waitFor();checks++;
  await page.getByRole('button',{name:'Review answers',exact:true}).click();
  await page.getByRole('heading',{name:'Study explanation',exact:true}).waitFor();
  await page.setViewportSize({width:1440,height:900});
  await page.screenshot({path:resolve(dir,'mcq-desktop.png'),fullPage:true});
  // Recovered/corrected written questions remain editorial self-assessment.
  await page.goto(url+'/?paperId=computing-20261130-csc-301-tutorial&course=CSC%20301');
  await page.getByRole('button',{name:'Question 20, unanswered',exact:true}).click();
  await page.getByLabel('Your answer',{exact:true}).fill('Each node has at most two children.');
  await page.getByRole('button',{name:'End Exam',exact:true}).click();
  await page.getByRole('button',{name:'End exam',exact:true}).click();
  await page.getByText('0 / 1',{exact:true}).waitFor();checks++;
  await page.getByRole('button',{name:'Review answers',exact:true}).click();
  await page.getByRole('button',{name:'Question 20, answered',exact:true}).click();
  await page.getByRole('heading',{name:'Study explanation',exact:true}).waitFor();
  await page.getByText(/A binary tree is a tree in which each node has at most two children/).waitFor();checks++;
  // Existing papers remain compatible without a type discriminator.
  const old=JSON.parse(readFileSync('apps/web/data/past-papers.json','utf8'))[0];
  await page.goto(url+'/?paperId='+old.id+'&course='+encodeURIComponent(old.courseCode));
  await page.getByRole('group',{name:'Answer options'}).waitFor();checks++;
  // Intake: full sessions, course mapping, native MCQs and source-image response parts.
  await page.goto(url+'/papers?course=CHM%20107');
  await page.getByRole('heading',{name:'2019/2020',exact:true}).waitFor();
  await page.getByRole('heading',{name:'2018/2019',exact:true}).waitFor(); checks++;
  await page.goto(url+'/?paperId=intake-20261203-chm107-2018-2019&course=CHM%20107');
  await page.getByLabel('Your answers for this part',{exact:true}).fill('1(a) Rough titre: 22.10 cm³.');
  await page.getByText('Part 1 of 1',{exact:false}).waitFor();
  assert.equal(await page.locator('figure img').evaluate(img=>img.complete && img.naturalWidth>0),true);
  assert.equal(await page.getByRole('group',{name:'Answer options'}).count(),0); checks++;
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:resolve(dir,'intake-scan-mobile.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(url+'/?paperId=intake-20261203-mth101-2016-2017-group-a&course=MTH%20101');
  await page.getByRole('group',{name:'Answer options'}).waitFor();
  await page.getByText('View original question page',{exact:true}).click();
  assert.equal(await page.locator('details img').evaluate(img=>img.complete && img.naturalWidth>0),true);
  await page.screenshot({path:resolve(dir,'intake-math-mobile.png'),fullPage:true}); checks++;
  await page.goto(url+'/?paperId=intake-20261203-phy101-2017-2018&course=PHY%20101');
  await page.getByRole('button',{name:'Question 31, unanswered',exact:true}).click();
  await page.getByRole('group',{name:'Answer options'}).waitFor(); checks++;
  await page.clock.install();
  await page.goto(url);
  await page.getByLabel('Your answer',{exact:true}).waitFor();
  await page.clock.fastForward(30*60*1000);
  await page.getByText(/Time is up/).waitFor();
  eq(await page.getByLabel('Your answer',{exact:true}).isDisabled(),true);
  const adminPage=await browser.newPage({viewport:{width:1440,height:1000}});
  adminPage.on('pageerror',e=>errors.push(e.message));adminPage.on('dialog',d=>d.accept());
  await adminPage.goto(url+'/admin/past-questions');
  await adminPage.getByRole('heading',{name:'Past Questions Bank'}).waitFor();
  await adminPage.getByRole('button',{name:/Science/}).click();
  await adminPage.getByRole('button',{name:/Physics.*exams/}).click();
  await adminPage.getByRole('button',{name:/PHY 102.*General Physics/}).click();
  await adminPage.getByRole('button',{name:/2016\/2017.*exams/}).click();
  await adminPage.getByRole('button',{name:/Open exam/}).click();
  await adminPage.getByLabel('Title',{exact:true}).fill('Reviewed Physics exam');
  await adminPage.getByRole('button',{name:'Save draft',exact:true}).click();
  await adminPage.getByText('Draft saved.',{exact:true}).waitFor();
  eq(bank.papers[0].published_revision,1);
  await adminPage.getByRole('button',{name:'Publish reviewed exam',exact:true}).click();
  await adminPage.getByText('Exam published. Students can now open this version.',{exact:true}).waitFor();
  eq(bank.papers[0].published_revision,3);
  await adminPage.screenshot({path:resolve(dir,'bank-editor-desktop.png'),fullPage:true});
  await adminPage.setViewportSize({width:390,height:844});
  await adminPage.screenshot({path:resolve(dir,'bank-editor-mobile.png'),fullPage:true});
  eq(await adminPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await adminPage.getByRole('button',{name:'Move to trash',exact:true}).click();
  await adminPage.getByRole('button',{name:'Restore as draft',exact:true}).waitFor();
  await adminPage.getByRole('button',{name:'Restore as draft',exact:true}).click();
  await adminPage.getByText('Exam restored as a draft.',{exact:true}).waitFor();
  eq(bank.papers[0].published_revision,null);
  await adminPage.getByRole('button',{name:'Back to bank',exact:false}).click();
  await adminPage.getByRole('button',{name:/Open exam/}).waitFor();
  await adminPage.screenshot({path:resolve(dir,'bank-mobile.png'),fullPage:true});
  await adminPage.close();
  eq(errors,[]);
  console.log(`Past-paper browser: ${checks} checks passed for student practice, admin hierarchy, draft/publication, trash/restoration and responsive layout.`);
} finally {await browser.close();await new Promise(done=>server.close(done));}
