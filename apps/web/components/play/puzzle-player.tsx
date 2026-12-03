"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { newRequestKey, qk, ScholauApiError } from "@scholau/api";
import { useScholauApi, usePuzzleLibrary } from "@scholau/api/react";
import { puzzleReward, replayPuzzle, type PuzzleGame, type PuzzleLevel, type PuzzleRun } from "@scholau/core";
import { Button } from "@/components/ui/button";
import "./play.css";
import { celebrateActivity } from "@/lib/celebrate-activity";
import { ArrowPathBoard } from "./arrow-path-board";
import { ArrowGameChrome, useArrowSound } from "./arrow-game-chrome";

const symbols = ["●", "▲", "◆", "★", "☀", "♥"];
const cardFace = (value: number) => symbols[value] ?? String(value + 1);
const directions = ["↑", "→", "↓", "←"];
const names = ["up", "right", "down", "left"];
const storageKey = (user: string, level: string) => `scholau:puzzle:v1:${user}:${level}`;
type LocalRun = PuzzleRun & { replaces_id?: string; mistakes?: number };
const mazeDirections = [
  { dx: 0, dy: -1, opposite: 2 },
  { dx: 1, dy: 0, opposite: 3 },
  { dx: 0, dy: 1, opposite: 0 },
  { dx: -1, dy: 0, opposite: 1 },
] as const;
type MazeRoute = { index: number; direction: number; path: number[]; exitDirection: number };

function createArrowMaze(level: PuzzleLevel) {
  const columns = level.width;
  const rows = level.cells.length / columns;
  const walls = Array.from({ length: level.cells.length }, () => [true, true, true, true]);
  const neighbor = (index: number, direction: number) => {
    const x = index % columns + mazeDirections[direction]!.dx;
    const y = Math.floor(index / columns) + mazeDirections[direction]!.dy;
    return x < 0 || x >= columns || y < 0 || y >= rows ? -1 : y * columns + x;
  };
  const routes: MazeRoute[] = level.cells.map((direction, index) => {
    const path = [index];
    const visited = new Set(path);
    let current = index;
    let exitDirection = direction;
    while (true) {
      const currentDirection = level.cells[current]!;
      const next = neighbor(current, currentDirection);
      if (next < 0) {
        exitDirection = currentDirection;
        break;
      }
      if (visited.has(next)) throw new Error(`Arrow route loops in ${level.id}.`);
      walls[current]![currentDirection] = false;
      walls[next]![mazeDirections[currentDirection]!.opposite] = false;
      path.push(next);
      visited.add(next);
      current = next;
    }
    return { index, direction, path, exitDirection };
  });

  const exits = new Set(routes.map(route => `${route.path[route.path.length - 1]}:${route.exitDirection}`));
  const wallSegments: string[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const index = y * columns + x;
      if (y === 0 && !exits.has(`${index}:0`)) wallSegments.push(`M${x} ${y}h1`);
      if (x === 0 && !exits.has(`${index}:3`)) wallSegments.push(`M${x} ${y}v1`);
      if (x === columns - 1 && !exits.has(`${index}:1`)) wallSegments.push(`M${x + 1} ${y}v1`);
      if (y === rows - 1 && !exits.has(`${index}:2`)) wallSegments.push(`M${x} ${y + 1}h1`);
      if (x < columns - 1 && walls[index]![1]) wallSegments.push(`M${x + 1} ${y}v1`);
      if (y < rows - 1 && walls[index]![2]) wallSegments.push(`M${x} ${y + 1}h1`);
    }
  }

  const pathData = (route: MazeRoute) => {
    const points = route.path.map(cell => `${cell % columns + 0.5} ${Math.floor(cell / columns) + 0.5}`);
    const last = route.path[route.path.length - 1]!;
    const x = last % columns + 0.5 + mazeDirections[route.exitDirection]!.dx * 0.5;
    const y = Math.floor(last / columns) + 0.5 + mazeDirections[route.exitDirection]!.dy * 0.5;
    points.push(`${x} ${y}`);
    return `M${points.join("L")}`;
  };
  return { columns, rows, routes, walls: wallSegments.join(" "), pathData };
}

export function PuzzlePlayer({ game, userId, initialLevel }: { game: PuzzleGame; userId: string; initialLevel?: string }) {
  const library = usePuzzleLibrary(userId);
  const [selected, setSelected] = useState<string | null>(initialLevel ?? null);
  useEffect(() => {
    if (game !== "arrows" || initialLevel) return;
    try {
      const saved = localStorage.getItem(`scholau:arrows:level:${userId}`);
      // The saved cursor is browser-only and restored after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setSelected(saved);
    } catch { /* The first level remains available without storage. */ }
  }, [game, initialLevel, userId]);
  function selectLevel(id: string) {
    setSelected(id);
    if (game === "arrows") try { localStorage.setItem(`scholau:arrows:level:${userId}`, id); } catch { /* Optional cursor. */ }
  }

  if (library.isPending) return <p className="text-sm text-ink-muted">Loading puzzles…</p>;
  if (library.isError) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>Puzzles are temporarily unavailable.</p><Button onClick={() => void library.refetch()}>Retry</Button></div>;
  const levels = library.data.levels.filter(l => l.game === game);
  const level = levels.find(l => l.id === selected) ?? levels[0];
  if (!level) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>This game is not available yet.</p></div>;
  const nextLevel = levels[levels.indexOf(level) + 1];
  return <div className={`puzzle-shell${game === "arrows" ? " puzzle-shell--arrows" : ""}`}>
    {game !== "arrows" && <>
    <div className="puzzle-toolbar"><Link href="/battles" className="text-sm text-brand-primary">← Play</Link><span className="text-xs text-ink-muted">Solo · {puzzleReward(level)} XP on first clear</span></div>
    <header><h1 className="text-xl font-semibold">Pairs</h1><p className="text-xs text-ink-muted">Turn over two cards. Find all {level.cells.length / 2} matching pairs.</p></header>
    <label className="puzzle-toolbar text-sm">Level<select className="min-h-11 rounded-xl border border-line bg-surface-card px-3 text-sm" value={level.id} onChange={event => setSelected(event.target.value)}>{levels.map(l => <option key={l.id} value={l.id}>Level {l.ordinal}{library.data.progress.some(r => r.level_id === l.id) ? " ✓" : ""}</option>)}</select></label>
    {library.data.progress.find(p => p.level_id === level.id) && <p className="text-xs text-ink-muted">Personal best: {library.data.progress.find(p => p.level_id === level.id)!.best_moves / (game === "pairs" ? 2 : 1)} moves</p>}
    </>}
    <Game key={level.id} level={level} userId={userId} cloud={library.data.runs.find(r => r.level_id === level.id)} hasNext={Boolean(nextLevel)} next={() => { if (nextLevel) selectLevel(nextLevel.id); }} />
  </div>;
}

function ArrowMazeBoard({ level, state, move }: { level: PuzzleLevel; state: ReturnType<typeof replayPuzzle>; move: (index: number) => void }) {
  const maze = useMemo(() => createArrowMaze(level), [level]);
  const trailId = `arrow-maze-trail-${level.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const removed = new Set(state.removed);
  return <div className="arrow-maze-board" role="group" aria-label="Arrow maze" style={{ aspectRatio: `${maze.columns} / ${maze.rows}` }}>
    <svg className="arrow-maze-art" viewBox={`0 0 ${maze.columns} ${maze.rows}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={trailId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#35b8ad" />
          <stop offset="100%" stopColor="#f2ae3d" />
        </linearGradient>
      </defs>
      <rect width={maze.columns} height={maze.rows} fill="#f6eddc" />
      {maze.routes.filter(route => removed.has(route.index)).map(route => <path key={`trail-${route.index}`} className="arrow-maze-cleared-route" d={maze.pathData(route)} stroke={`url(#${trailId})`} />)}
      <path className="arrow-maze-walls" d={maze.walls} />
    </svg>
    {maze.routes.map(route => {
      const x = route.index % maze.columns;
      const y = Math.floor(route.index / maze.columns);
      return <button
        key={route.index}
        type="button"
        className="puzzle-cell arrow-maze-cell"
        data-cleared={removed.has(route.index)}
        disabled={removed.has(route.index) || state.complete}
        aria-label={`Row ${Math.floor(route.index / level.width) + 1}, column ${route.index % level.width + 1}, arrow ${names[route.direction]}`}
        style={{ left: `${x / maze.columns * 100}%`, top: `${y / maze.rows * 100}%`, width: `${100 / maze.columns}%`, height: `${100 / maze.rows}%` }}
        onClick={() => move(route.index)}
      >{directions[route.direction]}</button>;
    })}
  </div>;
}

function Game({ level, userId, cloud, hasNext, next }: { level: PuzzleLevel; userId: string; cloud?: PuzzleRun; hasNext: boolean; next: () => void }) {
  const api = useScholauApi();
  const qc = useQueryClient();
  const [run, setRun] = useState<LocalRun | null>(null);
  const [status, setStatus] = useState("Loading saved game…");
  const [notice, setNotice] = useState("");
  const [paused, setPaused] = useState(false);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [hint, setHint] = useState<number>();
  const sound = useArrowSound();
  const latest = useRef<LocalRun | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const stopped = useRef(false);
  const alive = useRef(true);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acknowledged = useRef("");

  const sync = useCallback(() => {
    const current = latest.current;
    queue.current = queue.current.then(async () => {
      if (!current || stopped.current) return;
      const signature = `${current.id}:${JSON.stringify(current.moves)}`;
      if (signature === acknowledged.current) return;
      try {
        const saved = await api.savePuzzleRun({ id: current.id, levelId: level.id, moves: current.moves });
        acknowledged.current = signature;
        if (alive.current && latest.current?.id === saved.id && latest.current.moves.length === saved.moves.length) setStatus(saved.completed ? "Result verified and saved" : "Saved");
        void qc.invalidateQueries({ queryKey: qk.puzzles(userId) });
        if (saved.completed) {
          void qc.invalidateQueries({ queryKey: ["scholau"] });
          void celebrateActivity(api, qc, `puzzle:${saved.id}`, userId).catch(() => {});
        }
      } catch (error) {
        if (error instanceof ScholauApiError && ["STALE_REVISION", "FORBIDDEN", "VALIDATION_FAILED", "UNAUTHENTICATED"].includes(error.code)) {
          stopped.current = true;
          if (alive.current) setStatus("Save conflict. Reload before continuing.");
        } else if (alive.current) setStatus("Saved on this device · Cloud sync pending");
      }
    });
    return queue.current;
  }, [api, level.id, qc, userId]);

  useEffect(() => {
    alive.current = true;
    let initial: LocalRun = cloud ?? { id: newRequestKey(), level_id: level.id, moves: [], completed: false };
    try {
      const raw = localStorage.getItem(storageKey(userId, level.id));
      if (raw) {
        const local = JSON.parse(raw) as LocalRun;
        if (typeof local.id === "string" && /^[0-9a-f-]{36}$/i.test(local.id) && local.level_id === level.id && Array.isArray(local.moves)) {
          const checked = replayPuzzle(level, local.moves);
          // Same-run local writes can only extend the cloud prefix. Never overwrite another run silently.
          if (!cloud || (cloud.id === local.id && cloud.moves.every((m, i) => local.moves[i] === m) && local.moves.length >= cloud.moves.length) || (local.id !== cloud.id && (local.replaces_id === cloud.id || Date.parse(local.updated_at ?? "") > Date.parse(cloud.updated_at ?? "")))) initial = { ...local, completed: checked.complete };
        }
      }
    } catch { /* Storage may be blocked or contain obsolete data. */ }
    latest.current = initial;
    acknowledged.current = cloud && cloud.id === initial.id && JSON.stringify(cloud.moves) === JSON.stringify(initial.moves) ? `${cloud.id}:${JSON.stringify(cloud.moves)}` : "";
    // Restore only after hydration; browser storage is never read during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRun(initial);
    setStatus("Ready");
    const interval = setInterval(() => void sync(), 5000);
    const onHide = () => { if (document.visibilityState === "hidden") void sync(); };
    const onOnline = () => void sync();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      alive.current = false;
      clearInterval(interval);
      if (revealTimer.current) clearTimeout(revealTimer.current);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
      void sync();
    };
    // A cloud refetch must not replace the player's live board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id, userId, sync]);

  function persist(value: LocalRun) {
    value.updated_at = new Date().toISOString();
    latest.current = value;
    setRun(value);
    try { localStorage.setItem(storageKey(userId, level.id), JSON.stringify(value)); setStatus("Saved on this device"); }
    catch { setStatus("Device storage unavailable · Keep this page open until synced"); }
    if (value.completed) void sync();
  }
  function restart() {
    if (level.game !== "arrows" && run && !run.completed && run.moves.length && !window.confirm("Restart this level? Your current board will be replaced.")) return;
    void sync();
    stopped.current = false;
    setPaused(false); setNotice(""); setRevealed([]); setHint(undefined);
    if (revealTimer.current) clearTimeout(revealTimer.current);
    persist({ id: newRequestKey(), level_id: level.id, moves: [], completed: false, replaces_id: run?.id });
  }
  if (!run) return <p className="puzzle-status">{status}</p>;
  const state = replayPuzzle(level, run.moves);
  function move(index: number) {
    if (!run || paused || stopped.current || revealed.length || state.complete || (level.game === "arrows" && (run.mistakes ?? 0) >= 3)) return false;
    try {
      const moves = [...run.moves, index];
      const result = replayPuzzle(level, moves);
      if (level.game === "pairs" && state.open !== null) {
        setRevealed([state.open, index]);
        revealTimer.current = setTimeout(() => setRevealed([]), 750);
      }
      setNotice(""); setHint(undefined);
      if (level.game === "arrows") sound.play(result.complete ? "clear" : "tap");
      persist({ ...run, moves, completed: result.complete });
      return true;
    } catch (error) {
      if (level.game === "arrows") {
        persist({ ...run, mistakes: Math.min(3, (run.mistakes ?? 0) + 1) });
        setNotice("That path is blocked. Try an outward-facing arrow.");
      } else setNotice(error instanceof Error ? error.message : "Try another cell.");
      return false;
    }
  }
  if (level.game === "arrows") return <ArrowGameChrome level={level} remaining={level.cells.length - state.removed.length} lives={Math.max(0, 3 - (run.mistakes ?? 0))} complete={state.complete} paused={paused} status={notice || (/pending|unavailable|conflict/i.test(status) ? status : "")} hasNext={hasNext} next={next} restart={restart} pause={() => { setPaused(!paused); void sync(); }} muted={sound.muted} toggleSound={sound.toggle} hint={() => {
    for (let index = 0; index < level.cells.length; index++) {
      if (state.removed.includes(index)) continue;
      try { replayPuzzle(level, [...run.moves, index]); setHint(index); setNotice("Try the highlighted arrow."); break; } catch { /* Keep looking for a clear exit. */ }
    }
  }}>
    {level.version >= 3 ? <ArrowPathBoard level={level} state={state} move={move} hint={hint} disabled={paused || /conflict/i.test(status) || state.complete || (run.mistakes ?? 0) >= 3} /> : <ArrowMazeBoard level={level} state={state} move={move} />}
  </ArrowGameChrome>;
  return <>
    <div className="puzzle-toolbar"><span className="text-xs text-ink-muted">Level {level.ordinal}</span><span className="text-xs text-ink-muted">{level.game === "pairs" ? `${Math.floor(run.moves.length / 2)} moves` : `${level.cells.length - state.removed.length} arrows left`}</span><Button size="sm" variant="ghost" onClick={() => { setPaused(!paused); void sync(); }} disabled={state.complete}>{paused ? "Continue" : "Pause"}</Button></div>
    {paused ? <div className="puzzle-result"><p className="text-sm">Take your time. Your game is saved.</p><Button onClick={() => setPaused(false)}>Continue</Button></div> : <div className="puzzle-board" style={{ gridTemplateColumns: `repeat(${level.width}, minmax(0, 1fr))` }} aria-label="Pairs board">
      {level.cells.map((cell, i) => {
        const matched = state.matched.includes(i);
        const faceUp = matched || state.open === i || revealed.includes(i);
        return <button key={i} className="puzzle-cell" data-matched={matched} disabled={matched || state.open === i || state.complete || revealed.length > 0} aria-label={`Card ${i + 1}${faceUp ? `, ${cardFace(cell)}${matched ? ", matched" : ""}` : ", face down"}`} onClick={() => move(i)}>{faceUp ? cardFace(cell) : "?"}</button>;
      })}
    </div>}
    <p className="puzzle-status" role="status">{notice || status}</p>
    {state.complete && <div className="puzzle-result"><strong>Nicely done!</strong><p className="text-xs text-ink-muted">Level cleared. {puzzleReward(level)} XP on your first verified clear. {status.includes("verified") ? "Your result is verified." : "Your result will be verified when synced."}</p><Button onClick={next} disabled={!hasNext}>{hasNext ? "Next level" : "All levels complete"}</Button></div>}
    <div className="puzzle-toolbar"><Button size="sm" variant="outline" onClick={restart}>Restart</Button><Button size="sm" variant="ghost" onClick={() => void sync()}>Sync</Button></div>
  </>;
}
