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
const dir = resolve(".lecturer-verification/timetable");
await mkdir(dir, { recursive: true });
const profile = {id:"86000000-0000-4000-8000-000000000001"};
const data = {
  get_my_profile_v1: profile,
  get_my_timetable_v1: {slots:[],timezone:"Africa/Lagos"},
  get_home_summary_v1: {enrolled_courses:[{offering_id:"course-1",code:"CSC 101",title:"Computing"}]},
};
await writeFile(resolve(dir, "loader.cjs"), `const ts=require(${JSON.stringify(web.resolve("typescript"))});module.exports=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;`);
await writeFile(resolve(dir, "link.tsx"), `export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}`);
await writeFile(resolve(dir, "navigation.ts"), `export function useRouter(){return {push:path=>{window.lastRoute=path},refresh:()=>{},replace:()=>{}}}`);
await writeFile(resolve(dir, "image.tsx"), `export default function Image({unoptimized,priority,fill,...props}){return <img {...props}/>}`);
await writeFile(resolve(dir, "supabase.ts"), `export const client={auth:{signOut:async()=>({error:null})},rpc:async(name,args)=>{const res=await fetch('/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args,empty:location.search.includes('empty')})});return res.json()}};export const getBrowserSupabase=()=>client;`);
await writeFile(resolve(dir, "entry.tsx"), `import React from'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';import{createScholauApi}from'@scholau/api';import{ScholauApiProvider}from'@scholau/api/react';import{TimetablePage}from'@/components/timetable/timetable-page';import{client}from'./supabase';const api=createScholauApi(client);const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});createRoot(document.getElementById('root')).render(<QueryClientProvider client={qc}><ScholauApiProvider api={api}><TimetablePage/></ScholauApiProvider></QueryClientProvider>);`);
await writeFile(resolve(dir,"css-loader.cjs"), `module.exports=source=>{const names=Object.fromEntries([...source.matchAll(/\\.([A-Za-z_][\\w-]*)/g)].map(m=>[m[1],m[1]]));return 'const style=document.createElement("style");style.textContent='+JSON.stringify(source)+';document.head.append(style);export default '+JSON.stringify(names)+';';}`);
await new Promise((done, reject) => webpack({ mode: "development", devtool: false, entry: resolve(dir, "entry.tsx"), output: { path: dir, filename: "bundle.js", publicPath: "/" }, resolve: { extensions: [".tsx", ".ts", ".js", ".mjs"], modules: [resolve("apps/web/node_modules"), "node_modules"], alias: { "next/link": resolve(dir, "link.tsx"), "next/navigation": resolve(dir, "navigation.ts"), "next/image": resolve(dir, "image.tsx"), "@/lib/supabase/browser": resolve(dir, "supabase.ts"), "@": resolve("apps/web") } }, module: { rules: [{test:/\.css$/,use:[resolve(dir,"css-loader.cjs")]},{ test: /\.tsx?$/, use: [resolve(dir, "loader.cjs")] }] } }, (error, stats) => error ? reject(error) : stats.hasErrors() ? reject(Error(stats.toString({ all: false, errors: true }))) : done()));
const css = readdirSync("apps/web/.next/static", { recursive: true }).filter(n => n.endsWith(".css")).map(n => readFileSync(resolve("apps/web/.next/static", n), "utf8")).join("\n");
const calls = [], errors = [];
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/rpc") {
      let body = ""; for await (const chunk of req) body += chunk;
      const { name, args } = JSON.parse(body); calls.push(name);
      if (name === "save_my_timetable_v1") {
        data.get_my_timetable_v1 = {slots:args.p_slots,timezone:args.p_timezone};
      }
      let result = structuredClone(name === "save_my_timetable_v1" ? data.get_my_timetable_v1 : data[name]);
      if (!result) throw Error(`Unexpected RPC: ${name}`);
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ data: result, error: null, status: 200 })); return;
    }
    const url = new URL(req.url, "http://localhost");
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
try {
  await page.goto(url);
  await page.getByRole("heading", {name:"Timetable",exact:true}).waitFor();
  eq(await page.locator(".timeLabels > span").allTextContents(),["8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM"]);
  await page.getByRole("button",{name:"Edit timetable",exact:true}).click();
  await page.getByRole("checkbox",{name:/Monday/}).check();
  eq(await page.locator("select").count(),0);
  await page.getByRole("button",{name:"Monday starts",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("button",{name:"8 AM",exact:true}).click();
  await dialog.getByRole("button",{name:"30 minutes",exact:true}).click();
  await page.setViewportSize({width:320,height:740});
  eq(await dialog.evaluate(el=>el.getBoundingClientRect().width<=innerWidth),true);
  await page.screenshot({path:resolve(dir,"clock-mobile.png"),fullPage:true});
  await dialog.getByRole("button",{name:"Set time",exact:true}).click();
  eq(await page.getByRole("button",{name:"Monday starts",exact:true}).innerText(),"8:30 AM");
  await page.getByRole("button",{name:"Monday ends",exact:true}).click();
  await dialog.getByRole("button",{name:"8 AM",exact:true}).click();
  eq(await dialog.getByRole("button",{name:"30 minutes",exact:true}).isDisabled(),true);
  await dialog.getByRole("button",{name:"Choose hour",exact:true}).click();
  await dialog.getByRole("button",{name:"5 PM",exact:true}).click();
  eq(await dialog.getByRole("button",{name:"5 minutes",exact:true}).isDisabled(),true);
  await dialog.getByRole("button",{name:"Set time",exact:true}).click();
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await page.getByRole("heading",{name:"Timetable",exact:true}).waitFor();
  eq(await page.locator("article").count(),1);
  eq(calls.includes("save_my_timetable_v1"),true);
  eq(await page.getByText(/Reminders 1 hour before each lecture/).count(),1);
  await page.reload();
  await page.locator("article").waitFor();
  eq(await page.locator("article").getAttribute("title"),"CSC 101 \u00b7 8:30 AM\u20135:00 PM");
  await page.setViewportSize({width:1440,height:900});
  await page.screenshot({path:resolve(dir,"grid-desktop.png"),fullPage:true});
  eq(errors,[]);
  console.log(`Timetable browser: ${checks} checks passed, including clock selection, bounds, save/reload and mobile layout.`);
} finally {await browser.close();await new Promise(done=>server.close(done));}
