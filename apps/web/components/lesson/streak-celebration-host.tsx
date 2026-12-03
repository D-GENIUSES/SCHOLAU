"use client";

import { useEffect, useState } from "react";
import { subscribeStreakCelebration, type StreakCelebrationPayload } from "@/lib/streak-celebration-bus";
import { playStreakExtendedSound } from "@/lib/feedback-sounds";
import { FirstLessonCelebration } from "./first-lesson-celebration";

export function StreakCelebrationHost() {
  const [queue, setQueue] = useState<StreakCelebrationPayload[]>([]);
  const active = queue[0];
  const [ready, setReady] = useState(false);

  useEffect(() => subscribeStreakCelebration((payload) => setQueue(items => [...items, payload])), []);

  useEffect(() => {
    if (!active) return;
    // Wait for the game's native result dialog to finish before opening another modal.
    let timer: ReturnType<typeof setTimeout>;
    const reveal = () => {
      if (document.querySelector("dialog[open]")) timer = setTimeout(reveal, 100);
      else setReady(true);
    };
    timer = setTimeout(reveal, active.activityKey?.startsWith("puzzle:") ? 700 : 0);
    return () => clearTimeout(timer);
  }, [active]);
  useEffect(() => {
    if (active && ready) playStreakExtendedSound();
  }, [active, ready]);

  if (!active || !ready) return null;
  return (
    <FirstLessonCelebration
      key={`${active.localDate}:${active.activityKey}`}
      days={active.days}
      localDate={active.localDate}
      previousDays={active.previousDays}
      onClose={() => { setReady(false); setQueue(items => items.slice(1)); }}
    />
  );
}
