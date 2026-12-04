"use client";

import { Check } from "lucide-react";
import { StreakFlame } from "@/components/icons/streak-flame";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "./streak-celebration.css";

export const FIRST_LESSON_CELEBRATION_MS = 2500;

/** Presentation only; receives the server-confirmed streak after lesson completion. */
export function FirstLessonCelebration({
  days,
  localDate,
  previousDays = Math.max(0, days - 1),
  onClose,
}: {
  days: number;
  localDate: string;
  previousDays?: number;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    onClose?.();
  };
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = reduced ? [setTimeout(() => setStage(4), 0)] : [
      setTimeout(() => setStage(1), 300),
      setTimeout(() => setStage(2), 850),
      setTimeout(() => setStage(3), 1450),
      setTimeout(() => setStage(4), 1950),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);
  const weekday = (new Date(`${localDate}T12:00:00Z`).getUTCDay() + 6) % 7;
  const labels = ["M", "T", "W", "T", "F", "S", "S"];
  const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
    <DialogContent hideClose className="streak-celebration" data-stage={stage}>
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-primary">Daily streak</p>
      <div className="streak-ignite" aria-hidden="true"><span className="streak-halo" /><StreakFlame active={stage >= 1} tone="warm" size={104} /><span className="streak-ember ember-one" /><span className="streak-ember ember-two" /><span className="streak-ember ember-three" /></div>
      <ol className="streak-week" aria-label="This week's streak">
        {labels.map((label, index) => {
          const offset = weekday - index;
          const earned = offset >= 0 && offset < days;
          const checked = earned && (index !== weekday || stage >= 3);
          return <li key={names[index]} aria-label={`${names[index]}${index === weekday ? ", today" : ""}: ${earned ? "completed" : index > weekday ? "upcoming" : "not in current streak"}`} aria-current={index === weekday ? "date" : undefined} data-reveal={index === weekday && stage >= 3}>
            <span>{label}</span><span className="streak-day" data-complete={checked}>{checked ? <Check size={17} strokeWidth={3} aria-hidden /> : <span className="size-1 rounded-full bg-current" />}</span>
          </li>;
        })}
      </ol>
      <DialogTitle className="!p-0 !text-center"><span className="sr-only">{days} day streak</span><span aria-hidden="true" className="streak-big-count" key={stage >= 2 ? "new" : "old"}>{stage >= 2 ? days : previousDays}</span><span aria-hidden="true" className="streak-info-message block text-lg font-semibold text-brand-primary">{days === 1 ? "Your first day. Nice work!" : `${days} days in a row`}</span></DialogTitle>
      <DialogDescription className="streak-info-message text-center">{days === 1 ? "Show up again tomorrow and it counts." : "You did something today. Same time tomorrow?"}</DialogDescription>
      <Button className="w-full" disabled={stage < 4} onClick={close}>Got it</Button>
    </DialogContent>
  </Dialog>;
}
