"use client";
import { useId, useState } from "react";
import type { PuzzleLevel, PuzzleState } from "@scholau/core";
import { Button } from "@/components/ui/button";

export function ArrowPathBoard({ level, state, move }: { level: PuzzleLevel; state: PuzzleState; move: (index: number) => void }) {
  const marker = useId().replace(/:/g, "");
  const [zoom,setZoom]=useState(1);
  const height=level.height!;
  const removed=new Set(state.removed);
  return <div className="arrow-path-game">
    <div className="arrow-path-viewport" role="group" aria-label="Arrow paths board" style={{width:`min(100%, ${360*(level.width+.7)/(height+.7)+20}px)`}}>
      <svg className="arrow-path-art" viewBox={`-0.35 -0.35 ${level.width+0.7} ${height+0.7}`} style={{width:`${zoom*100}%`,maxWidth:"none"}} aria-label="Tap a whole arrow path to slide it out">
        <defs><marker id={marker} viewBox="0 0 6 6" refX="4.7" refY="3" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" /></marker></defs>
        {level.paths!.map((points,index)=>{
          if(removed.has(index))return null;
          const coordinates=points.map((point): [number, number]=>[point%level.width+.5,Math.floor(point/level.width)+.5]);
          if(coordinates.length===1){const [x,y]=coordinates[0]!;const d=level.cells[index]!;coordinates.unshift([x-[0,1,0,-1][d]!*.35,y-[-1,0,1,0][d]!*.35]);}
          const d=coordinates.map(([x,y],i)=>`${i?"L":"M"}${x},${y}`).join(" ");
          return <g key={index} className="arrow-path-control" role="button" tabIndex={0} aria-label={`Arrow ${index+1}`} onClick={()=>move(index)} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();move(index);}}}>
            <path d={d} className="arrow-path-hit" />
            <path d={d} className="arrow-path-line" markerEnd={`url(#${marker})`} />
          </g>;
        })}
      </svg>
    </div>
    {level.width>=9 && <div className="puzzle-toolbar"><span className="text-xs text-ink-muted">Zoom for a closer look</span><span className="flex gap-1"><Button size="sm" variant="ghost" aria-label="Zoom out" disabled={zoom===1} onClick={()=>setZoom(Math.max(1,zoom-.5))}>−</Button><Button size="sm" variant="ghost" aria-label="Zoom in" disabled={zoom===2} onClick={()=>setZoom(Math.min(2,zoom+.5))}>+</Button></span></div>}
  </div>;
}
