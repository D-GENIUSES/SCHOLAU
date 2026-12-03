"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarCog, Check, ChevronLeft } from "lucide-react";
import { useHomeSummary, useProfile, useScholauApi } from "@scholau/api/react";
import styles from "./timetable.module.css";
import { ClockTimePicker } from "./clock-time-picker";

type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
type Slot = { id: string; courseId: string; day: Day; start: string; end: string; notes: string };
const days: { key: Day; name: string; short: string }[] = [
  { key: 1, name: "Monday", short: "MON" }, { key: 2, name: "Tuesday", short: "TUE" },
  { key: 3, name: "Wednesday", short: "WED" }, { key: 4, name: "Thursday", short: "THU" },
  { key: 5, name: "Friday", short: "FRI" }, { key: 6, name: "Saturday", short: "SAT" },
  { key: 0, name: "Sunday", short: "SUN" },
];
const firstHour = 8;
const lastHour = 17;
const hourHeight = 54;
const emptySlot = (courseId: string, day: Day): Slot => ({ id: `${courseId}:${day}`, courseId, day, start: "", end: "", notes: "" });
const storagePrefix = "scholau:timetable:v1:";

function minute(value: string) {
  const [hour = 0, min = 0] = value.split(":").map(Number);
  return hour * 60 + min;
}

function isValidSlot(slot: Slot) {
  if (!/^\d{2}:\d{2}$/.test(slot.start) || !/^\d{2}:\d{2}$/.test(slot.end)) return false;
  const [startHour = 0, startMinute = 0] = slot.start.split(":").map(Number);
  const [endHour = 0, endMinute = 0] = slot.end.split(":").map(Number);
  return startHour < 24 && startMinute < 60 && endHour < 24 && endMinute < 60 && minute(slot.end) > minute(slot.start);
}

function displayTime(value: string) {
  const [hour = 0, min = 0] = value.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(min).padStart(2, "0")} ${suffix}`;
}

function hourLabel(hour: number) {
  return `${hour % 12 || 12}:00 ${hour >= 12 ? "PM" : "AM"}`;
}

export function TimetablePage() {
  const router = useRouter();
  const api = useScholauApi();
  const summary = useHomeSummary();
  const profile = useProfile();
  const courses = summary.data?.enrolled_courses ?? [];
  const owner = profile.data?.id;
  const storageKey = owner ? `${storagePrefix}${owner}` : null;
  const [slots, setSlots] = useState<Slot[]>([]);
  const [draft, setDraft] = useState<Slot[]>([]);
  const [editing, setEditing] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [saveError, setSaveError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [timezone, setTimezone] = useState("Africa/Lagos");

  useEffect(() => {
    if (!storageKey || !summary.data || loadedKey === storageKey) return;
    let cancelled = false;
    // Storage is scoped to the signed-in account; discard a pending load on account changes.
    void (async () => {
      let saved: Slot[];
      try {
        const result = await api.getTimetable();
        saved = result.slots ?? [];
        if (result.slots === null) {
          let legacy: Slot[] = [];
          try { legacy = JSON.parse(localStorage.getItem(storageKey) ?? "[]"); } catch { /* No usable legacy timetable. */ }
          if (Array.isArray(legacy) && legacy.length) {
            const valid = legacy.filter(slot => isValidSlot(slot) && summary.data.enrolled_courses.some(course => course.offering_id === slot.courseId));
            saved = (await api.saveTimetable(valid, result.timezone)).slots ?? [];
          }
        }
        if (cancelled) return;
        setTimezone(result.timezone);
      } catch {
        if (!cancelled) setLoadError(true);
        return;
      }
      if (cancelled) return;
      setSlots(saved);
      setLoadedKey(storageKey);
    })();
    return () => { cancelled = true; };
  }, [api, loadedKey, storageKey, summary.data]);

  const activeCourse = courses.find(course => course.offering_id === courseId) ?? courses[0];
  const selectedDays = useMemo(() => new Map(draft.filter(slot => slot.courseId === activeCourse?.offering_id).map(slot => [slot.day, slot])), [draft, activeCourse?.offering_id]);

  function startEditing() {
    setCourseId(courses[0]?.offering_id ?? "");
    setDraft(slots.map(slot => ({ ...slot })));
    setSaveError("");
    setEditing(true);
  }

  function toggleDay(day: Day) {
    if (!activeCourse) return;
    setSaveError("");
    const id = `${activeCourse.offering_id}:${day}`;
    setDraft(current => current.some(slot => slot.id === id)
      ? current.filter(slot => slot.id !== id)
      : [...current, emptySlot(activeCourse.offering_id, day)]);
  }

  function updateSlot(day: Day, patch: Partial<Slot>) {
    if (!activeCourse) return;
    setSaveError("");
    const id = `${activeCourse.offering_id}:${day}`;
    setDraft(current => current.map(slot => slot.id === id ? { ...slot, ...patch } : slot));
  }

  async function save() {
    if (!storageKey || saving) return;
    const invalid = draft.find(slot => !isValidSlot(slot) || slot.start < "08:00" || slot.end > "17:00");
    if (invalid) {
      const code = courses.find(course => course.offering_id === invalid.courseId)?.code ?? "Course";
      const day = days.find(item => item.key === invalid.day)?.name;
      setCourseId(invalid.courseId);
      setSaveError(`${code}, ${day}: choose times between 8:00 AM and 5:00 PM, with an end later than the start.`);
      requestAnimationFrame(() => document.getElementById(`slot-${invalid.day}`)?.scrollIntoView({ block: "center" }));
      return;
    }
    const valid = draft;
    setSaving(true);
    try {
      await api.saveTimetable(valid, timezone);
      try { localStorage.removeItem(storageKey); } catch { /* Server has saved the timetable. */ }
      setSlots(valid);
      setSaveError("");
      setEditing(false);
    } catch {
      setSaveError("Your timetable and reminders could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const scheduleGrid = <div className={styles.calendarScroll}>
    <div className={styles.calendar} style={{ "--day-count": days.length, "--hour-count": lastHour - firstHour, "--hour-height": `${hourHeight}px` } as CSSProperties & { "--day-count": number; "--hour-height": string }}>
      <div className={styles.dayHeader}>
        <span className={styles.corner} />
          {days.map(day => <span className={styles.dayName} key={day.key}>{day.short}</span>)}
      </div>
      <div className={styles.timeGrid}>
        <div className={styles.timeLabels}>{Array.from({ length: lastHour - firstHour + 1 }, (_, i) => <span key={i}>{hourLabel(firstHour + i)}</span>)}</div>
        {days.map(day => {
          const daySlots = slots.filter(slot => slot.day === day.key && minute(slot.end) > firstHour * 60 && minute(slot.start) < lastHour * 60);
          return <div className={styles.dayColumn} key={day.key} aria-label={day.name}>
            {Array.from({ length: lastHour - firstHour }, (_, i) => <span className={styles.hourCell} key={i} />)}
            {daySlots.map(slot => {
              const course = courses.find(item => item.offering_id === slot.courseId);
              const start = Math.max(minute(slot.start), firstHour * 60);
              const end = Math.min(minute(slot.end), lastHour * 60);
              const top = (start - firstHour * 60) / 60 * hourHeight;
              const height = (end - start) / 60 * hourHeight;
              return <article className={styles.event} key={slot.id} style={{ top: `${top}px`, height: `${height}px` }} title={`${course?.code ?? "Course"} · ${displayTime(slot.start)}–${displayTime(slot.end)}${slot.notes ? ` · ${slot.notes}` : ""}`}>
                <strong>{course?.code ?? "Course"}</strong><small>{displayTime(slot.start)}</small>{slot.notes && height >= 74 ? <small>{slot.notes}</small> : null}
              </article>;
            })}
          </div>;
        })}
      </div>
    </div>
  </div>;

  if (summary.isPending || profile.isPending) return <main className={styles.page}><p className={styles.loading}>Loading timetable…</p></main>;
  if (summary.isError || profile.isError) return <main className={styles.page}><div className={styles.empty}><p>Could not load your courses and timetable.</p><button className={styles.retry} type="button" onClick={() => void Promise.all([summary.refetch(), profile.refetch()])}>Try again</button></div></main>;
  if (loadError) return <main className={styles.page}><p role="alert">Could not load your timetable.</p><button type="button" onClick={() => window.location.reload()}>Try again</button></main>;
  if (loadedKey !== storageKey) return <main className={styles.page}><p className={styles.loading}>Loading timetable…</p></main>;

  if (editing) return <main className={styles.page}>
    <header className={styles.header}>
      <button className={styles.back} type="button" onClick={() => setEditing(false)} aria-label="Back to timetable"><ChevronLeft size={23} /></button>
      <h1>Set Timetable</h1>
      <button className={styles.done} type="button" onClick={() => void save()} disabled={saving}><Check size={16} /> {saving ? "Saving…" : "Done"}</button>
    </header>
    {courses.length ? <>
      <div className={styles.courseTabs} role="tablist" aria-label="Choose course">{courses.map(course => <button key={course.offering_id} type="button" role="tab" aria-selected={activeCourse?.offering_id === course.offering_id} className={styles.courseTab} onClick={() => setCourseId(course.offering_id)}>{course.code}</button>)}</div>
      <h2 className={styles.instruction}>Set the schedule for {activeCourse?.code}</h2>
      <p className={styles.caption}>Reminders arrive 1 hour before each lecture ({timezone}). <Link href="/notification-settings">Enable reminder notifications</Link>.</p>
      {saveError && <p className={styles.saveError} role="alert">{saveError}</p>}
      <div className={styles.dayList}>{days.map(day => {
        const slot = selectedDays.get(day.key);
        return <section id={`slot-${day.key}`} className={`${styles.dayCard} ${slot ? styles.dayCardActive : ""}`} key={day.key}>
          <label className={styles.dayToggle}>
            <span>{day.name} <span className={styles.repeat}>(Repeats weekly)</span></span>
            <input type="checkbox" checked={Boolean(slot)} onChange={() => toggleDay(day.key)} />
          </label>
          {slot ? <div className={styles.dayFields}>
            <div className={styles.timeFields}>
              <div><span className={styles.timeLabel}>Starts</span><ClockTimePicker label={`${day.name} starts`} value={slot.start} onChange={value => {
                updateSlot(day.key, { start: value, end: slot.end > value ? slot.end : "" });
              }} /></div>
              <span className={styles.connector} />
              <div><span className={styles.timeLabel}>Ends</span><ClockTimePicker label={`${day.name} ends`} value={slot.end} after={slot.start} onChange={value => {
                updateSlot(day.key, { end: value });
              }} /></div>
            </div>
            {slot.start && slot.end && !isValidSlot(slot) ? <p className={styles.validation}>End time must be later than start time.</p> : null}
          </div> : null}
        </section>;
      })}</div>
      
    </> : <div className={styles.empty}><p>No enrolled courses are available yet.</p><Link href="/onboarding/courses">Choose courses</Link></div>}
  </main>;

  return <main className={styles.page}>
    <header className={styles.header}>
      <button className={styles.back} type="button" onClick={() => router.push("/home#plan-your-day")} aria-label="Back to home"><ArrowLeft size={21} /></button>
      <h1>Timetable</h1>
      <button className={styles.edit} type="button" onClick={startEditing} aria-label="Edit timetable"><CalendarCog size={23} strokeWidth={1.8} /></button>
    </header>
    {slots.length ? <p className={styles.caption}>Your weekly classes · Reminders 1 hour before each lecture</p> : null}
    {scheduleGrid}
  </main>;
}
