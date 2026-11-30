"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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

export function PuzzlePlayer({ game, userId, initialLevel }: { game: PuzzleGame; userId: string; initialLevel?: string }) {
  const library = usePuzzleLibrary(userId);
  const [selected, setSelected] = useState<string | null>(initialLevel ?? null);
  if (library.isPending) return <p className="text-sm text-ink-muted">Loading puzzles…</p>;
  if (library.isError) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>Puzzles are temporarily unavailable.</p><Button onClick={() => void library.refetch()}>Retry</Button></div>;
  const levels = library.data.levels.filter(l => l.game === game);
  const level = levels.find(l => l.id === selected) ?? levels[0];
  if (!level) return <div className="puzzle-shell"><Link href="/battles">← Play</Link><p>This game is not available yet.</p></div>;
  return <div className="puzzle-shell">
    <div className="puzzle-toolbar"><Link href="/battles" className="text-sm text-brand-primary">← Play</Link><span className="text-xs text-ink-muted">Solo · No XP</span></div>
    <header><h1 className="text-xl font-semibold">{game === "arrows" ? "Arrows" : "Pairs"}</h1><p className="text-xs text-ink-muted">{game === "arrows" ? "Tap an arrow with a clear path to the edge." : "Turn over two cards. Find all six matching pairs."}</p></header>
    <label className="puzzle-toolbar text-sm">Level<select className="min-h-11 rounded-xl border border-line bg-surface-card px-3 text-sm" value={level.id} onChange={event => setSelected(event.target.value)}>{levels.map(l => <option key={l.id} value={l.id}>Level {l.ordinal}{library.data.progress.some(r => r.level_id === l.id) ? " ✓" : ""}</option>)}</select></label>
    {library.data.progress.find(p => p.level_id === level.id) && <p className="text-xs text-ink-muted">Personal best: {library.data.progress.find(p => p.level_id === level.id)!.best_moves / (game === "pairs" ? 2 : 1)} moves</p>}
    <Game key={level.id} level={level} userId={userId} cloud={library.data.runs.find(r => r.level_id === level.id)} next={() => setSelected(levels[(levels.indexOf(level) + 1) % levels.length]!.id)} />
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
    {paused ? <div className="puzzle-result"><p className="text-sm">Take your time. Your game is saved.</p><Button onClick={() => setPaused(false)}>Continue</Button></div> : <div className="puzzle-board" style={{ gridTemplateColumns: `repeat(${level.width}, minmax(0, 1fr))` }} aria-label={`${level.game === "arrows" ? "Arrows" : "Pairs"} board`}>
      {level.cells.map((cell, i) => {
        const removed = state.removed.includes(i);
        const matched = state.matched.includes(i);
        const faceUp = matched || state.open === i || revealed.includes(i);
        return <button key={i} className="puzzle-cell" data-cleared={removed} data-matched={matched} disabled={removed || matched || state.open === i || state.complete || revealed.length > 0} aria-label={level.game === "arrows" ? `Row ${Math.floor(i / level.width) + 1}, column ${i % level.width + 1}, arrow ${names[cell]}` : `Card ${i + 1}${faceUp ? `, ${symbols[cell]}${matched ? ", matched" : ""}` : ", face down"}`} onClick={() => move(i)}>{level.game === "arrows" ? directions[cell] : faceUp ? symbols[cell] : "?"}</button>;
      })}
    </div>}
    <p className="puzzle-status" role="status">{notice || status}</p>
    {state.complete && <div className="puzzle-result"><strong>Nicely done!</strong><p className="text-xs text-ink-muted">Level cleared. {status.includes("verified") ? "Your result is verified." : "Your result will be verified when synced."}</p><Button onClick={next}>Next level</Button></div>}
    <div className="puzzle-toolbar"><Button size="sm" variant="outline" onClick={restart}>Restart</Button><Button size="sm" variant="ghost" onClick={() => void sync()}>Sync</Button></div>
  </>;
}
