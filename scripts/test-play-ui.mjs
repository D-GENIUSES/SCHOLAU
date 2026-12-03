import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { createArrowPathLevels } from "./arrow-path-levels.mjs";
const runtime = createRequire(path.join(process.env.PLAY_TEST_RUNTIME ?? path.join(os.tmpdir(), "scholau-play-test-runtime"), "package.json"));
const { chromium } = runtime("playwright");
const local = createRequire(path.resolve("packages/core/package.json"));
const ts = local("typescript");
const compiled = ts.transpileModule(readFileSync("packages/core/src/play.ts", "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { replayPuzzle } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const legacyLevels = [...readFileSync("supabase/migrations/20261130000100_play_puzzles.sql", "utf8").matchAll(/\('([^']+)','(arrows|pairs)',(\d+),1,(\d+),'(\[[^']+\])'::jsonb\)/g)].map(m => ({ id: m[1], game: m[2], ordinal: +m[3], version: 1, width: +m[4], cells: JSON.parse(m[5]) }));
const growingPairs = [...readFileSync("supabase/migrations/20261203000200_puzzle_rewards_and_progression.sql", "utf8").matchAll(/values\('([^']+)','pairs',(\d+),2,4,null,'(\[[^']+\])'::jsonb,null\)/g)].map(m => ({ id: m[1], game: "pairs", ordinal: +m[2], version: 2, width: 4, cells: JSON.parse(m[3]) }));
const levels = [...createArrowPathLevels(), ...legacyLevels.filter(level => level.game === "pairs" && level.ordinal < 10), ...growingPairs];
const runs = new Map();
const progress = new Map();
let offline = false, saves = 0;
const origin = process.env.PLAY_TEST_ORIGIN ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [];
const output = path.resolve("test-results/play");
mkdirSync(output, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem("scholau.launch.session", "active"));
  await page.route("**/__play-fixture/*", async route => {
    const action = route.request().url().split("/").at(-1);
    if (action === "library") return route.fulfill({ json: { levels, runs: [...runs.values()], progress: [...progress.values()] } });
    if (action === "home") return route.fulfill({ json: { streak: { current: 1, longest: 1, active_today: true, local_date: "2026-12-03" } } });
    if (offline) return route.abort("failed");
    const a = route.request().postDataJSON();
    const level = levels.find(l => l.id === a.levelId);
    const completed = replayPuzzle(level, a.moves).complete;
    const run = { id: a.id, level_id: a.levelId, moves: a.moves, completed, updated_at: new Date().toISOString() };
    saves++; runs.set(run.level_id, run);
    if (completed) progress.set(run.level_id, { level_id: run.level_id, best_moves: a.moves.length });
    return route.fulfill({ json: run });
  });
  const visit = async game => { await page.goto(`${origin}/design-preview/play${game ? `?game=${game}` : ""}`, { waitUntil: "networkidle", timeout: 120000 }); };
  await visit();
  await page.getByRole("link", { name: /Arrows/ }).waitFor();
  assert.equal(await page.locator(".play-game-card").count(), 3);
  await page.screenshot({ path: path.join(output, "catalog-mobile.png") });
  await visit("arrows");
  await page.locator(".arrow-path-art").waitFor();

  const level = levels.find(l => l.id === "arrows-path-01");
  assert.equal(await page.locator(".arrow-path-control").count(), level.paths.length);
  await page.goto(`${origin}/design-preview/play?game=arrows&level=arrows-path-12`, {waitUntil:"networkidle"});
  await page.locator(".arrow-path-control").last().waitFor({state:"attached"});
  assert.match(await page.locator(".arrow-topbar h1").innerText(), /Level 12/);
  assert.ok((await page.locator(".arrow-path-viewport").boundingBox()).width<=400,"board stays compact");
  await page.screenshot({path:path.join(output,"arrows-expert-mobile.png")});
  await page.getByRole("button",{name:"Zoom in",exact:true}).click();
  assert.ok(await page.locator(".arrow-path-viewport").evaluate(el=>el.scrollWidth>el.clientWidth),"zoom remains inside the board");
  await page.getByRole("button",{name:"Zoom out",exact:true}).click();
  await visit("arrows");
  await page.locator(".arrow-path-control").last().waitFor({state:"attached"});
  await page.screenshot({path:path.join(output,"arrows-mobile.png")});
  for (const effect of ["tap", "clear"]) {
    const response = await page.request.get(`${origin}/sounds/arrows/${effect}.mp3`);
    assert.equal(response.status(), 200);
    assert.match(response.headers()["content-type"], /audio/);
  }
  await page.getByRole("button", {name:"Game settings"}).click();
  await page.getByRole("button", {name:/Sound/}).click();
  assert.match(await page.getByRole("button", {name:/Sound/}).innerText(), /Sound\s*Off/);
  await page.getByRole("button", {name:"Close settings"}).click();
  await page.reload({waitUntil:"networkidle"});
  await page.getByRole("button", {name:"Game settings"}).click();
  assert.match(await page.getByRole("button", {name:/Sound/}).innerText(), /Sound\s*Off/);
  await page.getByRole("button", {name:/Sound/}).click();
  await page.getByRole("button", {name:"Close settings"}).click();
  const blocked = level.cells.findIndex((_, index) => {try {replayPuzzle(level,[index]);return false;} catch{return true;}});
  assert.ok(blocked >= 0, "level contains a blocked arrow");
  await page.getByRole("button", {name:`Arrow ${blocked+1}`,exact:true}).press("Enter");
  await page.getByRole("img", {name:"2 of 3 lives"}).waitFor();
  assert.equal(await page.getByRole("button", {name:/^Arrow \d+$/}).count(), level.paths.length, "blocked arrow stays on board");
  await page.reload({waitUntil:"networkidle"});
  await page.getByRole("img", {name:"2 of 3 lives"}).waitFor();
  for(let i=0;i<2;i++) await page.getByRole("button", {name:`Arrow ${blocked+1}`,exact:true}).press("Enter");
  await page.getByRole("heading", {name:"A fresh start?"}).waitFor();
  await page.screenshot({path:path.join(output,"arrows-retry-mobile.png")});
  await page.getByRole("button", {name:"Try again",exact:true}).click();
  await page.getByRole("img", {name:"3 of 3 lives"}).waitFor();
  await page.getByRole("button", {name:"Hint",exact:true}).click();
  assert.equal(await page.locator("[data-hint=true]").count(),1);
  for (const width of [320,390,768]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), `arrow layout fits ${width}px`);
  }
  await page.setViewportSize({width:390,height:844});
  const moves = [];
  while (!replayPuzzle(level, moves).complete) {
    let choice = -1;
    for (let i = 0; i < level.cells.length; i++) {
      try { replayPuzzle(level, [...moves, i]); choice = i; break; } catch { /* blocked */ }
    }
    assert.notEqual(choice, -1, "every arrow level remains solvable");
    moves.push(choice);
  }
  for (const [moveIndex, choice] of moves.entries()) {
    if(moveIndex===0)await page.getByRole("button",{name:`Arrow ${choice+1}`,exact:true}).press("Enter");
    else {
      const head=level.paths[choice].at(-1);
      const point=await page.locator(".arrow-path-art").evaluate((svg,{head,width})=>{const p=svg.createSVGPoint();p.x=head%width+.5;p.y=Math.floor(head/width)+.5;const q=p.matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};},{head,width:level.width});
      await page.mouse.click(point.x,point.y);
    }
    if (moveIndex === 0) {
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      assert.equal(await page.locator(".arrow-path-viewport").count(), 0);
      await page.getByRole("button", { name: "Continue", exact: true }).last().click();
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForFunction(count=>document.querySelectorAll(".arrow-path-control").length===count,level.paths.length-1);
    }
  }
  await page.getByRole("heading", { name: "Fantastic!" }).waitFor();
  await page.screenshot({path:path.join(output,"arrows-win-mobile.png")});
  await page.getByRole("button", { name: "Next level", exact:true }).waitFor();
  await page.getByRole("heading", {name:"Level 2",exact:true}).waitFor({timeout:10000});
  await page.reload({waitUntil:"networkidle"});
  await page.getByRole("heading", {name:"Level 2",exact:true}).waitFor();
  await visit("pairs");
  await page.locator(".puzzle-cell").first().waitFor();
  await page.screenshot({ path: path.join(output, "pairs-mobile.png") });
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no overflow at ${width}px`);
    assert.ok((await page.locator(".puzzle-cell").first().boundingBox()).height >= 44, "touch targets");
  }
  const pairs = levels.find(l => l.id === "pairs-01");
  offline = true;
  await page.locator(".puzzle-cell").nth(0).click();
  await page.getByRole("button", { name: "Sync", exact: true }).click();
  await page.getByText("Saved on this device · Cloud sync pending", { exact: true }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Card 1,/ }).waitFor();
  assert.equal(await page.locator(".puzzle-cell").nth(0).innerText(), ["●", "▲", "◆", "★", "☀", "♥"][pairs.cells[0]]);
  offline = false;
  const mate = pairs.cells.findIndex((v, i) => i !== 0 && v === pairs.cells[0]);
  await page.locator(".puzzle-cell").nth(mate).click();
  await page.waitForTimeout(800);
  for (let symbol = 0; symbol < 6; symbol++) {
    if (symbol === pairs.cells[0]) continue;
    for (const i of pairs.cells.flatMap((v, i) => v === symbol ? [i] : [])) await page.locator(".puzzle-cell").nth(i).click();
    await page.waitForTimeout(800);
  }
  await page.getByText("Result verified and saved", { exact: true }).waitFor();
  assert.ok(saves > 0);
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".puzzle-cell").first().waitFor();
  assert.equal(await page.locator('.puzzle-cell[data-matched="true"]').count(), 0);
  await page.getByText("Personal best: 6 moves").waitFor();
  for (const [ordinal, count] of [[10,22],[30,32],[50,42],[90,62]]) {
    await page.getByRole("combobox").selectOption(`pairs-growing-${ordinal}`);
    await page.waitForFunction(count => document.querySelectorAll(".puzzle-cell").length === count, count);
    await page.getByText(`Turn over two cards. Find all ${count / 2} matching pairs.`, { exact: true }).waitFor();
    const level = growingPairs.find(l => l.ordinal === ordinal);
    const numbered = level.cells.findIndex(value => value >= 6);
    await page.locator(".puzzle-cell").nth(numbered).click();
    assert.equal(await page.locator(".puzzle-cell").nth(numbered).innerText(), String(level.cells[numbered] + 1));
    await page.setViewportSize({ width: 320, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "growing Pair boards fit mobile");
  }
  assert.deepEqual(errors, []);
  console.log("Play UI passed: compact catalog, both games, arrow lives/retry/hints, mute persistence, audio delivery, automatic next level, level resume, pause, reload, offline recovery, verification, records, restart, 320/390/768px layouts.");
} finally { await browser.close(); }
