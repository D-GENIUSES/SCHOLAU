"use client";

import { useState } from "react";
import { Clock3 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import styles from "./timetable.module.css";

const hours = Array.from({ length: 10 }, (_, index) => index + 8);
const minutes = Array.from({ length: 12 }, (_, index) => index * 5);
const timeValue = (hour: number, minute: number) => `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
const format = (hour: number, minute: number) => `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;

export function ClockTimePicker({ label, value, after = "", onChange }: {
  label: string; value: string; after?: string; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const allowed = (h: number, m: number) => {
    const time = timeValue(h, m);
    return time >= "08:00" && time <= "17:00" && time > after;
  };
  const canOpen = hours.some(h => minutes.some(m => allowed(h, m)));
  const selected = mode === "hour" ? hour % 12 : minute / 5;
  const angle = selected * 30;

  function show() {
    const initial = value && allowed(...value.split(":").map(Number) as [number, number])
      ? value : hours.flatMap(h => minutes.filter(m => allowed(h, m)).map(m => timeValue(h, m)))[0];
    if (!initial) return;
    const [h, m] = initial.split(":").map(Number);
    setHour(h!); setMinute(m!); setMode("hour"); setOpen(true);
  }

  return <>
    <button type="button" className={styles.timeTrigger} aria-label={label} aria-haspopup="dialog" disabled={!canOpen} onClick={show}>
      <span>{value ? format(...value.split(":").map(Number) as [number, number]) : "Select time"}</span><Clock3 size={16} aria-hidden="true" />
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={styles.clockDialog}>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>8:00 AM – 5:00 PM{after ? ` · After ${format(...after.split(":").map(Number) as [number, number])}` : ""}</DialogDescription>
        <div className={styles.clockReadout}>
          <button type="button" aria-label="Choose hour" aria-pressed={mode === "hour"} onClick={() => setMode("hour")}>{hour % 12 || 12}</button>
          <span>:</span>
          <button type="button" aria-label="Choose minutes" aria-pressed={mode === "minute"} onClick={() => setMode("minute")}>{String(minute).padStart(2, "0")}</button>
          <small>{hour >= 12 ? "PM" : "AM"}</small>
        </div>
        <p className={styles.clockPrompt}>{mode === "hour" ? "Choose an hour" : "Choose minutes"}</p>
        <div className={styles.clockFace} role="group" aria-label={mode === "hour" ? "Hours" : "Minutes"}>
          <span className={styles.clockHand} style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true" />
          {(mode === "hour" ? hours : minutes).map(number => {
            const position = mode === "hour" ? number % 12 : number / 5;
            const radians = position * Math.PI / 6;
            const disabled = mode === "hour" ? !minutes.some(m => allowed(number, m)) : !allowed(hour, number);
            return <button key={number} type="button" className={styles.clockNumber} disabled={disabled}
              style={{ left: `${50 + Math.sin(radians) * 39}%`, top: `${50 - Math.cos(radians) * 39}%` }}
              aria-label={mode === "hour" ? `${number % 12 || 12} ${number >= 12 ? "PM" : "AM"}` : `${number} minutes`}
              aria-pressed={mode === "hour" ? hour === number : minute === number}
              onClick={() => {
                if (mode === "hour") {
                  setHour(number);
                  if (!allowed(number, minute)) setMinute(minutes.find(m => allowed(number, m))!);
                  setMode("minute");
                } else setMinute(number);
              }}>{mode === "hour" ? number % 12 || 12 : String(number).padStart(2, "0")}</button>;
          })}
        </div>
        <div className={styles.clockActions}>
          <button type="button" onClick={() => setOpen(false)}>Cancel</button>
          <button type="button" disabled={!allowed(hour, minute)} onClick={() => { onChange(timeValue(hour, minute)); setOpen(false); }}>Set time</button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
