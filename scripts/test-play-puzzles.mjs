import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createArrowPathLevels, arrowPathDifficulty } from "./arrow-path-levels.mjs";
const runtime = createRequire(path.resolve(process.env.XP_TEST_RUNTIME ?? "../.xp-test-runtime", "package.json"));
const { PGlite } = runtime("@electric-sql/pglite");
const local = createRequire(path.resolve("packages/core/package.json"));
const ts = local("typescript");
const compiled = ts.transpileModule(fs.readFileSync("packages/core/src/play.ts", "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { replayPuzzle } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const db = new PGlite();
let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
const user = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const runId = n => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function save(id, level, moves) {
  const r = await db.query("select public.save_puzzle_run_v1($1,$2,$3::jsonb) as result", [id, level, JSON.stringify(moves)]);
  return r.rows[0].result;
}
async function rejects(fn, message) { await assert.rejects(fn, message); checks++; }
try {
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema private;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  create function private.require_user() returns uuid language plpgsql as $$ begin if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if; return auth.uid(); end $$;
  create function private.raise_error(code text,message text default null) returns void language plpgsql as $$ begin raise exception '%: %',code,coalesce(message,''); end $$;
  insert into auth.users values('${user}'),('${other}');`);
  await db.exec(fs.readFileSync("supabase/migrations/20261130000100_play_puzzles.sql", "utf8"));
  await db.exec(fs.readFileSync("supabase/migrations/20261130000201_progressive_arrow_mazes.sql", "utf8"));
  await db.exec(fs.readFileSync("supabase/migrations/20261130000300_arrow_path_puzzles.sql", "utf8"));
  await rejects(() => db.query("select public.get_puzzle_library_v1()"), /UNAUTHENTICATED/);
  await db.exec(`set request.jwt.claim.sub='${user}'`);
  const library = (await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data;
  check(library.levels.length === 24, "24 immutable levels");
  const generated = createArrowPathLevels();
  check(generated.length === 12, "twelve progressive path puzzles");
  let previous={arrows:0,bends:0,depth:0};
  for(const level of generated){
    const metrics=arrowPathDifficulty(level);
    check(metrics.arrows>previous.arrows && metrics.bends>=previous.bends && metrics.depth>=previous.depth, "difficulty increases in arrow count, bends and dependency depth");
    const used=new Set();
    for(const points of level.paths){
      for(const point of points){check(!used.has(point) && point>=0 && point<level.width*level.height,"paths never overlap or leave the board");used.add(point);}
      for(let i=1;i<points.length;i++)check(Math.abs(points[i]%level.width-points[i-1]%level.width)+Math.abs(Math.floor(points[i]/level.width)-Math.floor(points[i-1]/level.width))===1,"path segments are adjacent");
    }
    previous=metrics;
  }
  for (const expected of generated) {
    const stored = library.levels.find(level => level.id === expected.id);
    check(stored && stored.width === expected.width && JSON.stringify(stored.cells) === JSON.stringify(expected.cells) && JSON.stringify(stored.paths) === JSON.stringify(expected.paths), `${expected.id} matches deterministic source data`);
  }
  check((await db.query("select count(*)::int as count from private.puzzle_levels where id like 'arrows-%' and not enabled")).rows[0].count === 24, "legacy arrow levels remain stored but are disabled");
  const chainedLevel = { id: "test-chain", game: "arrows", ordinal: 1, version: 2, width: 2, cells: [1, 1, 2, 2] };
  assert.throws(() => replayPuzzle(chainedLevel, [0]), /Clear the arrows/); checks++;
  check(replayPuzzle(chainedLevel, [1, 0]).removed.length === 2, "arrows may follow already-cleared turns");
  await db.exec("insert into private.puzzle_levels(id,game,ordinal,version,width,cells) values ('test-loop','arrows',999,2,3,'[1,3,2,2,2,2]'::jsonb)");
  assert.throws(() => replayPuzzle({ ...chainedLevel, cells: [1, 3, 2, 2] }, [0]), /Clear the arrows/); checks++;
  await rejects(() => save(runId(800), "test-loop", [0]), /Arrow blocked/);
  await db.exec("update private.puzzle_levels set enabled=false where id='test-loop'");
  let sequence = 0;
  for (const level of library.levels) {
    let moves = [];
    if (level.game === "arrows") {
      while (!replayPuzzle(level, moves).complete) {
        let found = false;
        for (let i = 0; i < level.cells.length; i++) {
          try { replayPuzzle(level, [...moves, i]); moves.push(i); found = true; break; } catch { /* blocked */ }
        }
        check(found, `${level.id} remains solvable`);
      }
      const blocked = level.cells.findIndex((_, i) => { try { replayPuzzle(level, [i]); return false; } catch { return true; } });
      if (blocked >= 0) await rejects(() => save(runId(900 + sequence), level.id, [blocked]), /blocking|blocked/);
    } else {
      check(level.cells.length === 12 && new Set(level.cells).size === 6, "six pairs");
      for (let symbol = 0; symbol < 6; symbol++) moves.push(...level.cells.flatMap((v, i) => v === symbol ? [i] : []));
    }
    const id = runId(++sequence);
    const partial = moves.slice(0, 1);
    check(!(await save(id, level.id, partial)).completed, "partial saves are not wins");
    const result = await save(id, level.id, moves);
    check(result.completed && replayPuzzle(level, moves).complete, `${level.id} server/client agree`);
    check((await save(id, level.id, moves)).completed, "completion retries are idempotent");
    await rejects(() => save(id, level.id, partial), /STALE_REVISION/);
    await rejects(() => save(runId(100 + sequence), level.id, [-1]), /Invalid/);
    await rejects(() => save(runId(200 + sequence), level.id, [0.5]), /Invalid/);
    await rejects(() => save(runId(300 + sequence), level.id, [99]), /Invalid/);
    // Space out test fixtures so the deliberate new-run rate limit does not affect replay tests.
    await db.exec("update private.puzzle_runs set updated_at=now()-interval '2 minutes'");
  }
  await rejects(() => save(runId(500), "pairs-01", [0, 0]), /Invalid card/);
  await rejects(() => save(runId(500), "pairs-01", Array(257).fill(0)), /Move limit/);
  await rejects(() => save(runId(500), "missing", []), /unavailable/);
  await db.exec(`set request.jwt.claim.sub='${other}'`);
  check((await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data.runs.length === 0, "other user's games hidden");
  await rejects(() => save(runId(1), library.levels[0].id, []), /FORBIDDEN/);
  check(!(await db.query("select has_table_privilege('authenticated','private.puzzle_runs','INSERT') as allowed")).rows[0].allowed, "direct writes denied");
  check(!(await db.query("select has_function_privilege('anon','public.save_puzzle_run_v1(uuid,text,jsonb)','EXECUTE') as allowed")).rows[0].allowed, "anonymous saves denied");
  await db.exec(`set request.jwt.claim.sub='${user}'`);
  check((await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data.progress.length === 24, "verified personal records retained");
  await save(runId(600), "pairs-01", []);
  check((await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data.progress.length === 24, "restart preserves completion records");
  await save(runId(700), "pairs-01", [0, 1]);
  await rejects(() => save(runId(700), "pairs-01", [0, 2]), /STALE_REVISION/);
  await rejects(() => save(runId(701), "pairs-01", [null]), /Invalid/);
  await db.exec("update private.puzzle_levels set enabled=false where id='pairs-01'");
  await rejects(() => save(runId(701), "pairs-01", []), /unavailable/);
  check((await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data.levels.length === 23, "disabled levels leave the catalogue");
  console.log(`Play puzzles: ${checks} checks passed (engine + SQL replay, ownership, retries, limits, records).`);
} finally { await db.close(); }
