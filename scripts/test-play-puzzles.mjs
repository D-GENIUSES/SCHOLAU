import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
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
  await rejects(() => db.query("select public.get_puzzle_library_v1()"), /UNAUTHENTICATED/);
  await db.exec(`set request.jwt.claim.sub='${user}'`);
  const library = (await db.query("select public.get_puzzle_library_v1() as data")).rows[0].data;
  check(library.levels.length === 24, "24 immutable levels");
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
      if (blocked >= 0) await rejects(() => save(runId(900 + sequence), level.id, [blocked]), /blocked/);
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
