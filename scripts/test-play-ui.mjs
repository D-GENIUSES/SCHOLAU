import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
const runtime = createRequire(path.join(process.env.PLAY_TEST_RUNTIME ?? path.join(os.tmpdir(), "scholau-play-test-runtime"), "package.json"));
const { chromium } = runtime("playwright");
const levels = [...readFileSync("supabase/migrations/20261130000100_play_puzzles.sql", "utf8").matchAll(/\('([^']+)','(arrows|pairs)',(\d+),1,(\d+),'(\[[^']+\])'::jsonb\)/g)].map(m => ({ id: m[1], game: m[2], ordinal: +m[3], version: 1, width: +m[4], cells: JSON.parse(m[5]) }));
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
    if (offline) return route.abort("failed");
    const a = route.request().postDataJSON();
    const level = levels.find(l => l.id === a.levelId);
    const completed = level.game === "arrows" ? a.moves.length === level.cells.length : new Set(a.moves.filter((_, i) => i % 2 === 0 && level.cells[a.moves[i]] === level.cells[a.moves[i + 1]])).size === 6;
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
  await page.locator(".puzzle-cell").first().waitFor();
  const level = levels.find(l => l.id === "arrows-01");
  assert.equal(await page.locator(".arrow-maze-board").count(), 1);
  assert.equal(await page.locator(".arrow-maze-cell").count(), level.cells.length);
  assert.ok(await page.locator(".arrow-maze-head").count() > 40, "maze has a dense directional path network");
  await page.screenshot({ path: path.join(output, "arrows-mobile.png") });
  await page.setViewportSize({ width: 676, height: 1024 });
  assert.ok((await page.locator(".arrow-maze-board").boundingBox()).width >= 500, "maze scales up on desktop");
  await page.screenshot({ path: path.join(output, "arrows-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  const removed = new Set();
  while (removed.size < level.cells.length) {
    let choice;
    for (let i = 0; i < level.cells.length; i++) {
      if (removed.has(i)) continue;
      const d = level.cells[i], dx = [0, 1, 0, -1][d], dy = [-1, 0, 1, 0][d];
      let x = i % level.width + dx, y = Math.floor(i / level.width) + dy, clear = true;
      while (x >= 0 && x < level.width && y >= 0 && y < level.width) { if (!removed.has(y * level.width + x)) clear = false; x += dx; y += dy; }
      if (clear) { choice = i; break; }
    }
    assert.notEqual(choice, undefined);
    await page.locator(".puzzle-cell").nth(choice).click(); removed.add(choice);
    if (removed.size === 1) {
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      assert.equal(await page.locator(".puzzle-board").count(), 0);
      await page.getByRole("button", { name: "Continue", exact: true }).last().click();
      await page.reload({ waitUntil: "networkidle" });
      await page.locator('.puzzle-cell[data-cleared="true"]').waitFor({ state: "attached" });
    }
  }
  await page.getByText("Result verified and saved", { exact: true }).waitFor();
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
  assert.deepEqual(errors, []);
  console.log("Play UI passed: compact catalog, both games, pause, reload, offline recovery, verification, records, restart, 320/390/768px layouts.");
} finally { await browser.close(); }
