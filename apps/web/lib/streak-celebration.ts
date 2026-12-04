import type { CompleteLessonResult } from "@scholau/api";

const STORAGE_PREFIX = "scholau.streak-celebration.v2:";
const shown = new Set<string>();

/** Celebrate completed activity without inventing an extra streak day. */
export function shouldCelebrateStreak(result: CompleteLessonResult): boolean {
  return !result.already_completed && result.streak.active_today && result.streak.current > 0;
}
export function streakCelebrationStorageKey(owner: string): string { return STORAGE_PREFIX + owner; }
export function streakCelebrationAlreadyShown(owner: string, localDate: string): boolean {
  if (!owner || !localDate) return true;
  if (shown.has(JSON.stringify([owner, localDate]))) return true;
  try {
    const saved = JSON.parse(localStorage.getItem(streakCelebrationStorageKey(owner)) ?? "null");
    // Existing per-activity records also mean today's celebration has been shown.
    return saved?.date === localDate && (saved.shown === true || (Array.isArray(saved.activities) && saved.activities.length > 0));
  } catch { return false; }
}
export function markStreakCelebrationShown(owner: string, localDate: string): void {
  if (!owner || !localDate) return;
  shown.add(JSON.stringify([owner, localDate]));
  try {
    const key = streakCelebrationStorageKey(owner);
    localStorage.setItem(key, JSON.stringify({ date: localDate, shown: true }));
  } catch { /* Storage restrictions must not block activity completions. */ }
}
