"use client";

import { useEffect, useMemo, useState } from "react";
import { lessonSectionId, type LessonBlock } from "@scholau/core";
import { splitLessonIntoSteps } from "@/lib/lesson-steps";
import { normalizeNoteBlocks } from "@/lib/lesson-note-blocks";
import { LessonBlocks } from "./blocks";

export function LessonStepper({ blocks, lessonId, version }: { blocks: LessonBlock[]; lessonId: string; version: string }) {
  const anchoredBlocks = useMemo(() => blocks.map((block, index) => ({ ...block, section_id: lessonSectionId(block, index) })), [blocks]);
  const allCheckpoints = anchoredBlocks.filter((block) => block.type === "checkpoint");
  const source = { kind: "checkpoint" as const, lessonId, version };
  const steps = useMemo(() => splitLessonIntoSteps(normalizeNoteBlocks(anchoredBlocks)), [anchoredBlocks]);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const pages = Array.from(document.querySelectorAll<HTMLElement>("[data-reader-page]"));
    const key = `reader:${lessonId}:${version}`;
    let saved = 0;
    try { saved = Number(localStorage.getItem(key)); } catch {}
    if (new URLSearchParams(location.search).get("focus") === "worked_example") saved = steps.findIndex(s => s.blocks.some(b => b.type === "worked_example" || (b.type === "callout" && b.tone === "example")));
    const params = new URLSearchParams(location.search);
    const section = params.get("version") === version ? params.get("section") : null;
    const target = section ? document.getElementById(section) : null;
    if (target) target.scrollIntoView();
    else if (saved > 0) pages[saved]?.scrollIntoView();
    function track() {
      let i = 0;
      pages.forEach((p,n) => { if (p.getBoundingClientRect().top < innerHeight * .4) i = n; });
      setIndex(i);
      try { localStorage.setItem(key,String(i)); } catch {}
    }
    track();
    document.addEventListener("scroll",track,true);
    return () => document.removeEventListener("scroll",track,true);
  }, [steps,lessonId,version]);
  return <div className="document-reader">
    <select aria-label="Go to page" value={index} onChange={e => document.getElementById(`reader-page-${e.target.value}`)?.scrollIntoView()}>
      {steps.map((_,i) => <option key={i} value={i}>Page {i+1} of {steps.length}</option>)}
    </select>
    {steps.map((step,i) => <section key={i} className="document-sheet" data-reader-page id={`reader-page-${i}`} aria-label={`Page ${i+1}`}>
      <LessonBlocks blocks={step.blocks} source={source} allCheckpoints={allCheckpoints}/>
    </section>)}
  </div>;
}
