"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, Heart, Lightbulb, Pause, RotateCcw, Settings2, Volume2, VolumeX, X } from "lucide-react";
import type { PuzzleLevel } from "@scholau/core";

export function useArrowSound() {
  const [muted, setMuted] = useState(false);
  const sounds = useRef<Record<string, HTMLAudioElement>>({});
  useEffect(() => {
    // Restore the browser preference after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setMuted(localStorage.getItem("scholau:arrows:muted") === "true"); } catch { /* Optional preference. */ }
    const audio = sounds.current;
    return () => { Object.values(audio).forEach(sound => { sound.pause(); sound.src = ""; }); };
  }, []);
  function toggle() { setMuted(value => { try { localStorage.setItem("scholau:arrows:muted", String(!value)); } catch {} return !value; }); }
  function play(name: "tap" | "clear") {
    if (muted) return;
    try {
      const sound = sounds.current[name] ??= new Audio(`/sounds/arrows/${name}.mp3`);
      sound.volume = name === "tap" ? .65 : .45;
      sound.currentTime = 0;
      void sound.play().catch(() => {});
    } catch { /* A browser without audio still has full gameplay. */ }
  }
  return { muted, toggle, play };
}

export function ArrowGameChrome({ level, remaining, lives, complete, paused, status, hasNext, next, restart, pause, hint, muted, toggleSound, children }: {
  level: PuzzleLevel; remaining: number; lives: number; complete: boolean; paused: boolean; status: string; hasNext: boolean; next: () => void; restart: () => void; pause: () => void; hint: () => void; muted: boolean; toggleSound: () => void; children: ReactNode;
}) {
  const illustrationId = useId().replace(/:/g, "");
  const [settings, setSettings] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const result = useRef<HTMLButtonElement>(null);
  const endDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!complete) {
      const reset = setTimeout(() => setCelebrate(false), 0);
      return () => clearTimeout(reset);
    }
    const timer = setTimeout(() => { setCelebrate(true); }, 550);
    return () => clearTimeout(timer);
  }, [complete]);
  useEffect(() => {
    if (!celebrate) return;
    result.current?.focus();
    if (!hasNext) return;
    const timer = setTimeout(next, 2800);
    return () => clearTimeout(timer);
  }, [celebrate, hasNext, next]);
  useEffect(() => {
    if (!settings) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLDialogElement>(".arrow-settings");
    dialog?.showModal();
    return () => { dialog?.close(); previous?.focus(); };
  }, [settings]);
  const failed = lives === 0 && !complete;
  useEffect(() => {
    if (!failed && !(complete && celebrate)) return;
    const dialog = endDialog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [failed, complete, celebrate]);
  return <div className="arrow-experience">
    <header className="arrow-topbar"><Link href="/battles" aria-label="Back to Play"><ChevronLeft size={25} /></Link><h1>Level {level.ordinal}</h1><button type="button" aria-label="Game settings" onClick={() => setSettings(true)}><Settings2 size={22} /></button></header>
    <div className="arrow-hud"><span className="arrow-counter" aria-label={`${remaining} arrows left`}><ArrowUpRight size={14} />{remaining}</span><span className="arrow-hearts" role="img" aria-label={`${lives} of 3 lives`}>{[1, 2, 3].map(i => <Heart key={i} size={25} className={i <= lives ? "is-full" : ""} />)}</span><span className="arrow-mode">{level.ordinal <= 6 ? "Normal" : "Hard"}</span></div>
    <div className="arrow-stage">{paused ? <div className="arrow-pause"><Pause size={30} /><h2>A little breather.</h2><button className="arrow-primary" onClick={pause}>Continue</button></div> : children}
      {complete && !celebrate && <span className="arrow-praise" role="status">Nice work!</span>}
    </div>
    <div className="arrow-tools"><button type="button" aria-label="Restart level" onClick={restart}><RotateCcw size={19} /></button><button type="button" aria-label="Hint" onClick={hint} disabled={complete || paused || failed}><Lightbulb size={22} /></button><button type="button" aria-label={paused ? "Continue" : "Pause"} onClick={pause} disabled={complete || failed}><Pause size={19} /></button></div>
    <p className="arrow-message" role="status">{status}</p>
    {failed && <dialog ref={endDialog} className="arrow-end-overlay" aria-labelledby="arrow-retry-title" onCancel={event => event.preventDefault()}><div className="arrow-end-card"><Heart size={38} /><h2 id="arrow-retry-title">A fresh start?</h2><p>Clear the arrows ahead before tapping.</p><button className="arrow-primary" autoFocus onClick={restart}>Try again</button><Link href="/battles">Back to Play</Link></div></dialog>}
    {complete && celebrate && <dialog ref={endDialog} className="arrow-win" aria-labelledby="arrow-win-title" onCancel={event => event.preventDefault()}><div className="arrow-confetti" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#ffe067", "#71e2cc", "#ff91ba", "#fff"][i % 4], animationDelay: `${i % 7 * .11}s`, transform: `rotate(${i * 31}deg)` }} />)}</div><div className="arrow-win-card">{level.paths ? <svg className="arrow-win-preview" viewBox={`0 0 ${level.width + 1} ${(level.height ?? level.width) + 1}`} aria-hidden="true"><defs><marker id={`${illustrationId}-win`} viewBox="0 0 6 6" refX="4" refY="3" markerWidth="3" markerHeight="3" orient="auto"><path d="m0 0 6 3-6 3Z" fill="#111943" /></marker></defs>{level.paths.map((points, index) => <path key={index} d={points.map((point, i) => `${i ? "L" : "M"}${point % level.width + 1},${Math.floor(point / level.width) + 1}`).join(" ")} fill="none" stroke="#111943" strokeWidth=".14" strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#${illustrationId}-win)`} />)}</svg> : <span className="arrow-win-symbol" aria-hidden="true">✦</span>}<h2 id="arrow-win-title">Fantastic!</h2><p>Level {level.ordinal} cleared · {5 + Math.floor(level.cells.length / 10) * 5} XP on first verified clear</p><button ref={result} className="arrow-primary" onClick={hasNext ? next : restart}>{hasNext ? "Next level" : "Play again"}</button><Link href="/battles">Back to Play</Link></div></dialog>}
    {settings && <dialog className="arrow-settings" onCancel={() => setSettings(false)} onClose={() => setSettings(false)}><div className="arrow-settings-title"><h2>Settings</h2><button aria-label="Close settings" onClick={() => setSettings(false)}><X size={20} /></button></div><button className="arrow-setting-row" onClick={toggleSound}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}Sound<span>{muted ? "Off" : "On"}</span></button><button className="arrow-setting-row" onClick={() => { setSettings(false); pause(); }}><Pause size={20} />{paused ? "Continue" : "Pause game"}</button><button className="arrow-setting-row" onClick={() => { setSettings(false); restart(); }}><RotateCcw size={20} />Restart level</button><p>Tap arrows with a clear path. Blocked arrows cost a heart.</p></dialog>}
  </div>;
}
