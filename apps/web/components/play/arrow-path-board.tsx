"use client";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { PuzzleLevel, PuzzleState } from "@scholau/core";
import { Minus, Plus } from "lucide-react";

export function ArrowPathBoard({ level, state, move, disabled = false, hint }: { level: PuzzleLevel; state: PuzzleState; move: (index: number) => boolean; disabled?: boolean; hint?: number }) {
  const marker = useId().replace(/:/g, "");
  const [zoom, setZoom] = useState(1);
  const [flights, setFlights] = useState<number[]>([]);
  const [blocked, setBlocked] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const height = level.height!;
  const removed = new Set(state.removed);
  function tap(index: number) {
    if (disabled || removed.has(index)) return;
    if (move(index)) {
      setFlights(previous => [...previous, index]);
      timers.current.push(setTimeout(() => setFlights(previous => previous.filter(f => f !== index)), 440));
    } else {
      setBlocked(index);
      timers.current.push(setTimeout(() => setBlocked(null), 350));
    }
  }
  return <div className="arrow-path-game" style={{ maxWidth: `min(100%, ${level.width * 22 + 22}px)` }}>
    <div className="arrow-path-viewport" role="group" aria-label="Arrow paths board">
      <svg className="arrow-path-art" viewBox={`-0.5 -0.5 ${level.width + 1} ${height + 1}`} style={{ width: `${zoom * 100}%`, maxWidth: "none" }} aria-label="Tap a whole arrow path to slide it out">
        <defs><pattern id={`${marker}-dots`} width="1" height="1" patternUnits="userSpaceOnUse" x=".5" y=".5"><circle cx="0" cy="0" r=".035" fill="#c9cee2" /></pattern></defs>
        <rect x="0" y="0" width={level.width} height={height} fill={`url(#${marker}-dots)`} />
        {level.paths!.map((points, index) => {
          const flying = flights.includes(index);
          if (removed.has(index) && !flying) return null;
          const coordinates = points.map((point): [number, number] => [point % level.width + .5, Math.floor(point / level.width) + .5]);
          const direction = level.cells[index]!;
          const dx = [0, 1, 0, -1][direction]!, dy = [-1, 0, 1, 0][direction]!;
          if (coordinates.length === 1) { const [x, y] = coordinates[0]!; coordinates.unshift([x - dx * .35, y - dy * .35]); }
          const [hx, hy] = coordinates[coordinates.length - 1]!;
          const length = coordinates.slice(1).reduce((total, [x, y], i) => total + Math.abs(x - coordinates[i]![0]) + Math.abs(y - coordinates[i]![1]), 0);
          const distance = Math.max(level.width, height) + length + 2;
          const d = coordinates.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
          const extended = `${d}L${hx + dx * distance},${hy + dy * distance}`;
          const angle = [-90, 0, 90, 180][direction];
          return <g key={index} className="arrow-path-control" data-flying={flying || undefined} data-blocked={blocked === index || undefined} data-hint={hint === index || undefined} role={flying ? undefined : "button"} tabIndex={disabled || flying ? -1 : 0} aria-disabled={disabled || undefined} aria-label={`Arrow ${index + 1}`} onClick={() => tap(index)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tap(index); } }} style={{ "--flight-x": `${dx * distance}px`, "--flight-y": `${dy * distance}px`, "--flight-distance": -distance } as CSSProperties}>
            {!flying && <path d={d} className="arrow-path-hit" />}
            <path d={flying ? extended : d} className="arrow-path-line" strokeDasharray={flying ? `${length} ${distance + length + 1}` : undefined} />
            <g className="arrow-path-head-flight"><path className="arrow-path-head" d="M-.27,-.2 L0,0 L-.27,.2" transform={`translate(${hx} ${hy}) rotate(${angle})`} /></g>
          </g>;
        })}
      </svg>
    </div>
    {level.width >= 9 && <div className="arrow-zoom"><button type="button" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(Math.max(1, zoom - .5))}><Minus size={17} /></button><button type="button" aria-label="Zoom in" disabled={zoom === 2} onClick={() => setZoom(Math.min(2, zoom + .5))}><Plus size={17} /></button></div>}
  </div>;
}
