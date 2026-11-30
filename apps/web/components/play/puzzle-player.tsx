"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { newRequestKey, qk, ScholauApiError } from "@scholau/api";
import { useScholauApi, usePuzzleLibrary } from "@scholau/api/react";
import { replayPuzzle, type PuzzleGame, type PuzzleLevel, type PuzzleRun } from "@scholau/core";
import { Button } from "@/components/ui/button";
import "./play.css";

const symbols = ["●", "▲", "◆", "★", "☀", "♥"];
const directions = ["↑", "→", "↓", "←"];
const names = ["up", "right", "down", "left"];
const storageKey = (user: string, level: string) => `scholau:puzzle:v1:${user}:${level}`;
type LocalRun = PuzzleRun & { replaces_id?: string };
const mazeColumns = 18;
const mazeRows = 24;
const mazeDirections = [
  { dx: 0, dy: -1, opposite: 2 },
  { dx: 1, dy: 0, opposite: 3 },
  { dx: 0, dy: 1, opposite: 0 },
  { dx: -1, dy: 0, opposite: 1 },
] as const;
type MazeCell = { walls: boolean[] };
type MazeRoute = { index: number; start: number; direction: number; path: number[]; exitDirection: number };

function createArrowMaze(level: PuzzleLevel) {
  const size = mazeColumns * mazeRows;
  const cells: MazeCell[] = Array.from({ length: size }, () => ({ walls: [true, true, true, true] }));
  let seed = 2166136261;
  for (const char of level.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const random = () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const neighbor = (index: number, direction: number) => {
    const x = index % mazeColumns + mazeDirections[direction]!.dx;
    const y = Math.floor(index / mazeColumns) + mazeDirections[direction]!.dy;
    return x < 0 || x >= mazeColumns || y < 0 || y >= mazeRows ? -1 : y * mazeColumns + x;
  };

  const visited = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const current = stack[stack.length - 1]!;
    const options = mazeDirections.map((_, direction) => ({ direction, next: neighbor(current, direction) }))
      .filter(option => option.next >= 0 && !visited.has(option.next));
    if (!options.length) {
      stack.pop();
      continue;
    }
    const { direction, next } = options[Math.floor(random() * options.length)]!;
    cells[current]!.walls[direction] = false;
    cells[next]!.walls[mazeDirections[direction]!.opposite] = false;
    visited.add(next);
    stack.push(next);
  }

  const rows = Math.ceil(level.cells.length / level.width);
  const routes: MazeRoute[] = level.cells.map((direction, index) => {
    const row = Math.floor(index / level.width);
    const column = index % level.width;
    const x = Math.round(1 + column / Math.max(1, level.width - 1) * (mazeColumns - 3));
    const y = Math.round(1 + row / Math.max(1, rows - 1) * (mazeRows - 3));
    const start = y * mazeColumns + x;
    const path = [start];
    let current = start;
    let next = neighbor(current, direction);
    while (next >= 0) {
      cells[current]!.walls[direction] = false;
      cells[next]!.walls[mazeDirections[direction]!.opposite] = false;
      path.push(next);
      current = next;
      next = neighbor(current, direction);
    }
    return { index, start, direction, path, exitDirection: direction };
  });

  const exits = new Set(routes.map(route => `${route.path[route.path.length - 1]}:${route.exitDirection}`));
  const walls: string[] = [];
  for (let y = 0; y < mazeRows; y++) {
    for (let x = 0; x < mazeColumns; x++) {
      const index = y * mazeColumns + x;
      const cell = cells[index]!;
      if (y === 0 && !exits.has(`${index}:0`)) walls.push(`M${x} ${y}h1`);
      if (x === 0 && !exits.has(`${index}:3`)) walls.push(`M${x} ${y}v1`);
      if (x === mazeColumns - 1 && !exits.has(`${index}:1`)) walls.push(`M${x + 1} ${y}v1`);
      if (y === mazeRows - 1 && !exits.has(`${index}:2`)) walls.push(`M${x} ${y + 1}h1`);
      if (x < mazeColumns - 1 && cell.walls[1]) walls.push(`M${x + 1} ${y}v1`);
      if (y < mazeRows - 1 && cell.walls[2]) walls.push(`M${x} ${y + 1}h1`);
    }
  }

  const pathData = (route: MazeRoute) => {
    const points = route.path.map(cell => `${cell % mazeColumns + 0.5} ${Math.floor(cell / mazeColumns) + 0.5}`);
    const last = route.path[route.path.length - 1]!;
    const x = last % mazeColumns + 0.5 + mazeDirections[route.exitDirection]!.dx * 0.5;
    const y = Math.floor(last / mazeColumns) + 0.5 + mazeDirections[route.exitDirection]!.dy * 0.5;
    points.push(`${x} ${y}`);
    return `M${points.join("L")}`;
  };
  const arrowheads = new Map<string, { x: number; y: number; direction: number }>();
  const activeCells = new Set(routes.map(route => route.start));
  const directionToExit = new Int8Array(size).fill(-1);
  const queue: number[] = [];
  for (const route of routes) {
    const exit = route.path[route.path.length - 1]!;
    if (directionToExit[exit] === -1) {
      directionToExit[exit] = route.exitDirection;
      queue.push(exit);
    }
  }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor]!;
    for (let direction = 0; direction < mazeDirections.length; direction++) {
      const next = neighbor(current, direction);
      if (next >= 0 && !cells[current]!.walls[direction] && directionToExit[next] === -1) {
        directionToExit[next] = mazeDirections[direction]!.opposite;
        queue.push(next);
      }
    }
  }
  for (let cell = 0; cell < size; cell++) {
    const direction = directionToExit[cell]!;
    if (direction >= 0 && !activeCells.has(cell) && (Math.imul(cell ^ seed, 2654435761) >>> 0) % 3 === 0) {
      arrowheads.set(`${cell}:${direction}`, {
        x: cell % mazeColumns + 0.5,
        y: Math.floor(cell / mazeColumns) + 0.5,
        direction,
      });
    }
  }
  for (const route of routes) {
    for (let i = 0; i < route.path.length - 1; i++) {
      const from = route.path[i]!;
      const to = route.path[i + 1]!;
      const direction = mazeDirections.findIndex((_, direction) => neighbor(from, direction) === to);
      if (i > 0) arrowheads.set(`${from}:${direction}`, {
        x: from % mazeColumns + 0.5,
        y: Math.floor(from / mazeColumns) + 0.5,
        direction,
      });
    }
  }
  return { routes, walls: walls.join(" "), pathData, arrowheads: [...arrowheads.values()] };
}

export function PuzzlePlayer({ game, userId, initialLevel }: { game: PuzzleGame; userId: string; initialLevel?: string }) {
  const library = usePuzzleLibrary(userId);
  const [selected, setSelected] = useState<string | null>(initialLevel ?? null);
  if (library.isPending) return <p className="text-sm text-ink-muted">Loading puzzles…</p>;
  if (library.isError) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>Puzzles are temporarily unavailable.</p><Button onClick={() => void library.refetch()}>Retry</Button></div>;
  const levels = library.data.levels.filter(l => l.game === game);
  const level = levels.find(l => l.id === selected) ?? levels[0];
  if (!level) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>This game is not available yet.</p></div>;
  return <div className={`puzzle-shell${game === "arrows" ? " puzzle-shell--arrows" : ""}`}>
    <div className="puzzle-toolbar"><Link href="/battles" className="text-sm text-brand-primary">← Play</Link><span className="text-xs text-ink-muted">Solo · No XP</span></div>
    <header><h1 className="text-xl font-semibold">{game === "arrows" ? "Arrows" : "Pairs"}</h1><p className="text-xs text-ink-muted">{game === "arrows" ? "Tap an arrow with a clear path to the edge." : "Turn over two cards. Find all six matching pairs."}</p></header>
    <label className="puzzle-toolbar text-sm">Level<select className="min-h-11 rounded-xl border border-line bg-surface-card px-3 text-sm" value={level.id} onChange={event => setSelected(event.target.value)}>{levels.map(l => <option key={l.id} value={l.id}>Level {l.ordinal}{library.data.progress.some(r => r.level_id === l.id) ? " ✓" : ""}</option>)}</select></label>
    {library.data.progress.find(p => p.level_id === level.id) && <p className="text-xs text-ink-muted">Personal best: {library.data.progress.find(p => p.level_id === level.id)!.best_moves / (game === "pairs" ? 2 : 1)} moves</p>}
    <Game key={level.id} level={level} userId={userId} cloud={library.data.runs.find(r => r.level_id === level.id)} next={() => setSelected(levels[(levels.indexOf(level) + 1) % levels.length]!.id)} />
  </div>;
}

function ArrowMazeBoard({ level, state, move }: { level: PuzzleLevel; state: ReturnType<typeof replayPuzzle>; move: (index: number) => void }) {
  const maze = useMemo(() => createArrowMaze(level), [level]);
  const trailId = `arrow-maze-trail-${level.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const removed = new Set(state.removed);
  return <div className="arrow-maze-board" role="group" aria-label="Arrow maze">
    <svg className="arrow-maze-art" viewBox={`0 0 ${mazeColumns} ${mazeRows}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={trailId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#35b8ad" />
          <stop offset="100%" stopColor="#f2ae3d" />
        </linearGradient>
      </defs>
      <rect width={mazeColumns} height={mazeRows} fill="#f6eddc" />
      {maze.routes.map(route => <path key={`route-${route.index}`} className="arrow-maze-route" d={maze.pathData(route)} />)}
      {maze.routes.filter(route => removed.has(route.index)).map(route => <path key={`trail-${route.index}`} className="arrow-maze-cleared-route" d={maze.pathData(route)} stroke={`url(#${trailId})`} />)}
      <path className="arrow-maze-walls" d={maze.walls} />
      {maze.arrowheads.map((arrow, index) => {
        const { dx, dy } = mazeDirections[arrow.direction]!;
        const perpendicularX = -dy;
        const perpendicularY = dx;
        const tipX = arrow.x + dx * 0.18;
        const tipY = arrow.y + dy * 0.18;
        const baseX = arrow.x - dx * 0.08;
        const baseY = arrow.y - dy * 0.08;
        const points = `${tipX},${tipY} ${baseX + perpendicularX * 0.085},${baseY + perpendicularY * 0.085} ${baseX - perpendicularX * 0.085},${baseY - perpendicularY * 0.085}`;
        return <polygon key={`arrow-${index}`} className="arrow-maze-head" points={points} />;
      })}
    </svg>
    {maze.routes.map(route => {
      const x = route.start % mazeColumns;
      const y = Math.floor(route.start / mazeColumns);
      return <button
        key={route.index}
        type="button"
        className="puzzle-cell arrow-maze-cell"
        data-cleared={removed.has(route.index)}
        disabled={removed.has(route.index) || state.complete}
        aria-label={`Row ${Math.floor(route.index / level.width) + 1}, column ${route.index % level.width + 1}, arrow ${names[route.direction]}`}
        style={{ left: `${(x - 0.5) / mazeColumns * 100}%`, top: `${(y - 0.5) / mazeRows * 100}%`, width: `${200 / mazeColumns}%`, height: `${200 / mazeRows}%` }}
        onClick={() => move(route.index)}
      >{directions[route.direction]}</button>;
    })}
  </div>;
}

function Game({ level, userId, cloud, next }: { level: PuzzleLevel; userId: string; cloud?: PuzzleRun; next: () => void }) {
  const api = useScholauApi();
  const qc = useQueryClient();
  const [run, setRun] = useState<LocalRun | null>(null);
  const [status, setStatus] = useState("Loading saved game…");
  const [notice, setNotice] = useState("");
  const [paused, setPaused] = useState(false);
  const [revealed, setRevealed] = useState<number[]>([]);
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
    if (run && !run.completed && run.moves.length && !window.confirm("Restart this level? Your current board will be replaced.")) return;
    void sync();
    stopped.current = false;
    setPaused(false); setNotice(""); setRevealed([]);
    if (revealTimer.current) clearTimeout(revealTimer.current);
    persist({ id: newRequestKey(), level_id: level.id, moves: [], completed: false, replaces_id: run?.id });
  }
  if (!run) return <p className="puzzle-status">{status}</p>;
  const state = replayPuzzle(level, run.moves);
  function move(index: number) {
    if (!run || paused || stopped.current || revealed.length || state.complete) return;
    try {
      const moves = [...run.moves, index];
      const result = replayPuzzle(level, moves);
      if (level.game === "pairs" && state.open !== null) {
        setRevealed([state.open, index]);
        revealTimer.current = setTimeout(() => setRevealed([]), 750);
      }
      setNotice("");
      persist({ ...run, moves, completed: result.complete });
    } catch (error) { setNotice(error instanceof Error ? error.message : "Try another cell."); }
  }
  return <>
    <div className="puzzle-toolbar"><span className="text-xs text-ink-muted">Level {level.ordinal} · {level.game === "pairs" ? Math.floor(run.moves.length / 2) : run.moves.length} moves</span><Button size="sm" variant="ghost" onClick={() => { setPaused(!paused); void sync(); }} disabled={state.complete}>{paused ? "Continue" : "Pause"}</Button></div>
    {paused ? <div className="puzzle-result"><p className="text-sm">Take your time. Your game is saved.</p><Button onClick={() => setPaused(false)}>Continue</Button></div> : level.game === "arrows" ? <ArrowMazeBoard level={level} state={state} move={move} /> : <div className="puzzle-board" style={{ gridTemplateColumns: `repeat(${level.width}, minmax(0, 1fr))` }} aria-label="Pairs board">
      {level.cells.map((cell, i) => {
        const matched = state.matched.includes(i);
        const faceUp = matched || state.open === i || revealed.includes(i);
        return <button key={i} className="puzzle-cell" data-matched={matched} disabled={matched || state.open === i || state.complete || revealed.length > 0} aria-label={`Card ${i + 1}${faceUp ? `, ${symbols[cell]}${matched ? ", matched" : ""}` : ", face down"}`} onClick={() => move(i)}>{faceUp ? symbols[cell] : "?"}</button>;
      })}
    </div>}
    <p className="puzzle-status" role="status">{notice || status}</p>
    {state.complete && <div className="puzzle-result"><strong>Nicely done!</strong><p className="text-xs text-ink-muted">Level cleared. {status.includes("verified") ? "Your result is verified." : "Your result will be verified when synced."}</p><Button onClick={next}>Next level</Button></div>}
    <div className="puzzle-toolbar"><Button size="sm" variant="outline" onClick={restart}>Restart</Button><Button size="sm" variant="ghost" onClick={() => void sync()}>Sync</Button></div>
  </>;
}
