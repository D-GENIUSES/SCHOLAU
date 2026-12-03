import type { CompleteLessonResult } from "@scholau/api";

const STORAGE_PREFIX = "scholau.streak-celebration.v2:";
const shown = new Set<string>();

/** Celebrate completed activity without inventing an extra streak day. */
export function shouldCelebrateStreak(result: CompleteLessonResult): boolean {
  return !result.already_completed && result.streak.active_today && result.streak.current > 0;
}
export function streakCelebrationStorageKey(owner: string): string { return STORAGE_PREFIX + owner; }
export function streakCelebrationAlreadyShown(owner: string, localDate: string, activityKey = "daily"): boolean {
  if (!owner || !localDate || !activityKey) return true;
  if (shown.has(JSON.stringify([owner, localDate, activityKey]))) return true;
  try {
    const saved = JSON.parse(localStorage.getItem(streakCelebrationStorageKey(owner)) ?? "null");
    return saved?.date === localDate && Array.isArray(saved.activities) && saved.activities.includes(activityKey);
  } catch { return false; }
}
export function markStreakCelebrationShown(owner: string, localDate: string, activityKey = "daily"): void {
  if (!owner || !localDate || !activityKey) return;
  shown.add(JSON.stringify([owner, localDate, activityKey]));
  try {
    const key = streakCelebrationStorageKey(owner);
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    const activities: string[] = saved?.date === localDate && Array.isArray(saved.activities) ? saved.activities : [];
    localStorage.setItem(key, JSON.stringify({ date: localDate, activities: [...new Set([...activities, activityKey])] }));
  } catch { /* Storage restrictions must not block activity completions. */ }
}
