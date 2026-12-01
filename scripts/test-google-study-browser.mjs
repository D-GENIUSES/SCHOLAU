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
const dir = resolve(".lecturer-verification/google-study");
await mkdir(dir, { recursive: true });
const now="2026-12-01T10:00:00Z";
const id=n=>`85000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const profile={id:id(9),server_time:now,needs_onboarding:true,roles:["student"],academic:null};
const catalogue={university_id:id(1),faculties:[{id:id(2),name:"Faculty of Science"}],departments:[{id:id(3),faculty_id:id(2),name:"Computer Science"}],levels:[{id:id(4),label:"300 Level"}],academic_periods:[{id:id(5),label:"2026/2027"}],semesters:[{id:id(6),academic_period_id:id(5),label:"First semester"}]};
let stored={},failSave=false,refreshed=0;
const submissions=[],academicCalls=[],keys=[];
await writeFile(resolve(dir, "loader.cjs"), `const ts=require(${JSON.stringify(web.resolve("typescript"))});module.exports=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;`);
await writeFile(resolve(dir, "link.tsx"), `export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}`);
await writeFile(resolve(dir, "navigation.ts"), `export function useRouter(){return {push:path=>{window.lastRoute=path},refresh:()=>{},replace:()=>{}}}`);
await writeFile(resolve(dir, "image.tsx"), `export default function Image({unoptimized,priority,fill,...props}){return <img {...props}/>}`);
await writeFile(resolve(dir,"supabase.ts"),`export const client={rpc:async(name,args)=>{const res=await fetch('/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args})});return res.json()},auth:{getUser:async()=>client.rpc('test_user',{}),updateUser:async(args)=>client.rpc('test_save',args),refreshSession:async()=>client.rpc('test_refresh',{})}};export const getBrowserSupabase=()=>client;`);
await writeFile(resolve(dir, "entry.tsx"), `import React from'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{createScholauApi}from'@scholau/api';import{ScholauApiProvider}from'@scholau/api/react';import{AcademicProfileStep}from'@/components/onboarding/academic-profile-step';import{client}from'./supabase';const api=createScholauApi(client);const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});createRoot(document.getElementById('root')).render(<QueryClientProvider client={qc}><ScholauApiProvider api={api}><AcademicProfileStep changeRequested={false}/></ScholauApiProvider></QueryClientProvider>);`);
await writeFile(resolve(dir,"css-loader.cjs"), `module.exports=source=>{const names=Object.fromEntries([...source.matchAll(/\\.([A-Za-z_][\\w-]*)/g)].map(m=>[m[1],m[1]]));return 'const style=document.createElement("style");style.textContent='+JSON.stringify(source)+';document.head.append(style);export default '+JSON.stringify(names)+';';}`);
await new Promise((done, reject) => webpack({ mode: "development", devtool: false, entry: resolve(dir, "entry.tsx"), output: { path: dir, filename: "bundle.js", publicPath: "/" }, resolve: { extensions: [".tsx", ".ts", ".js", ".mjs"], modules: [resolve("apps/web/node_modules"), "node_modules"], alias: { "next/link": resolve(dir, "link.tsx"), "next/navigation": resolve(dir, "navigation.ts"), "next/image": resolve(dir, "image.tsx"), "@/lib/supabase/browser": resolve(dir, "supabase.ts"), "@": resolve("apps/web") } }, module: { rules: [{test:/\.css$/,use:[resolve(dir,"css-loader.cjs")]},{ test: /\.tsx?$/, use: [resolve(dir, "loader.cjs")] }] } }, (error, stats) => error ? reject(error) : stats.hasErrors() ? reject(Error(stats.toString({ all: false, errors: true }))) : done()));
const css = readdirSync("apps/web/.next/static", { recursive: true }).filter(n => n.endsWith(".css")).map(n => readFileSync(resolve("apps/web/.next/static", n), "utf8")).join("\n");
const calls = [], errors = [], photoSizes = [];
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/rpc") {
      let body = ""; for await (const chunk of req) body += chunk;
      const {name,args}=JSON.parse(body);calls.push(name);
      let result=null,error=null;
      if(name==='test_user')result={user:{user_metadata:stored}};
      else if(name==='test_save'){
        submissions.push(args);
        if(failSave){error={message:'Save failed'};failSave=false;}else {stored=args.data;result={user:{user_metadata:stored}};}
      }else if(name==='test_refresh'){refreshed++;result={session:{}};}
      else if(name==='get_my_profile_v1')result=profile;
      else if(name==='get_registration_options_v1')result=args.p_university_slug==='adeleke-university-ede-osun-state'?catalogue:null;
      else if(name==='get_onboarding_options_v1')result={universities:[{id:id(1),name:'Adeleke University',slug:'adeleke-university-ede-osun-state'}],faculties:catalogue.faculties,departments:catalogue.departments,levels:catalogue.levels,academic_periods:catalogue.academic_periods,semesters:catalogue.semesters};
      else if(name==='set_academic_profile_v1'){academicCalls.push(args);keys.push(args.p_request_key);result=profile;}
      else throw Error('Unexpected RPC '+name);
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ data: result, error, status: error?503:200 })); return;
    }
    const url = new URL(req.url, "http://localhost");
    if(url.pathname === "/api/profile-photo") {photoSizes.push(Number(url.searchParams.get("size")));res.setHeader("Content-Type","image/svg+xml");res.end(await readFile(resolve("apps/web/public/avatars/person-0.svg")));return;}
    if (url.pathname.endsWith(".js")) { const file = resolve(dir, "." + url.pathname); assert.ok(file.startsWith(dir + "/") || file.startsWith(dir + "\\")); res.setHeader("Content-Type", "text/javascript"); res.end(await readFile(file)); return; }
    if (url.pathname === "/style.css") { res.setHeader("Content-Type", "text/css"); res.end(css); return; }
    if (url.pathname.startsWith("/avatars/")) { res.setHeader("Content-Type", "image/svg+xml"); res.end(await readFile(resolve("apps/web/public", "." + url.pathname))); return; }
    res.setHeader("Content-Type", "text/html; charset=utf-8"); res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body class="bg-surface-page text-ink"><main style="max-width:900px;margin:auto;padding:16px"><div id="root"></div></main><script src="/bundle.js"></script></body></html>`);
  } catch (error) { errors.push(error.message); res.statusCode = 500; res.end(error.message); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage(); page.setDefaultTimeout(12000); page.on("pageerror", e => errors.push(e.message));
let checks = 0; const eq = (a, b) => { assert.deepEqual(a, b); checks++; };
const url = `http://127.0.0.1:${server.address().port}`;
const chooseUniversity=async(query)=>{await page.getByRole('combobox',{name:'University',exact:true}).fill(query);await page.getByRole('option').first().click();};
const catalogueDetails=async()=>{
 await chooseUniversity('Adeleke');
 await page.getByLabel('Faculty',{exact:true}).selectOption({label:'Faculty of Science'});
 await page.getByLabel('Department',{exact:true}).selectOption({label:'Computer Science'});
 await page.getByLabel('Level',{exact:true}).selectOption(id(4));
 await page.getByLabel('Current semester',{exact:true}).selectOption(id(6));
};
try{
 await page.goto(url);
 const university=page.getByRole('combobox',{name:'University',exact:true});
 await university.click();eq((await page.getByRole('option').count())>100,true);
 await chooseUniversity('UNILAG');
 await page.getByLabel('Faculty',{exact:true}).fill('Science');
 await page.getByLabel('Department',{exact:true}).fill('Computer Science');
 await page.getByLabel('Current semester',{exact:true}).selectOption('second');
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.lastRoute==='/home');
 eq(stored.academic_profile.universitySlug.startsWith('university-of-lagos'),true);
 eq(stored.academic_profile.faculty,'Science');eq(stored.academic_profile.currentSemester,'second');
 eq(academicCalls.length,0);eq(refreshed,1);
 await page.reload();
 await university.waitFor();
 eq(await university.inputValue(),stored.academic_profile.universityName);
 eq(await page.getByLabel('Faculty',{exact:true}).inputValue(),'Science');
 // Moving from a catalogue university back to another university clears IDs and dependent fields.
 await catalogueDetails();
 await chooseUniversity('UNILAG');
 await page.getByLabel('Faculty',{exact:true}).waitFor();
 eq(await page.getByLabel('Faculty',{exact:true}).inputValue(),'');
 eq(await page.getByLabel('Department',{exact:true}).inputValue(),'');
 eq(await page.getByLabel('Current semester',{exact:true}).inputValue(),'');
 eq(await page.getByLabel('Level',{exact:true}).count(),0);
 stored={};await page.goto(url);
 await catalogueDetails();
 failSave=true;
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'could not be saved'}).waitFor();
 eq(await page.evaluate(()=>window.lastRoute),undefined);
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.lastRoute==='/onboarding/courses');
 eq(academicCalls.length,2);eq(keys[0],keys[1]);
 eq(stored.academic_profile.catalogProfile.universityId,id(1));
 eq(stored.academic_profile.currentSemester,'first');eq(refreshed,2);
 await page.reload();
 await page.getByRole('heading',{name:'Saved from registration',exact:true}).waitFor();checks++;
 eq(await page.getByRole('combobox',{name:'University',exact:true}).count(),0);
 eq(errors,[]);
 console.log(`Google study browser: ${checks} checks passed for full university list, non-catalogue save/reload, dependent-field resets, catalogue selection, refresh, idempotent retry and existing saved details.`);
}finally{await browser.close();await new Promise(done=>server.close(done));}
