import type { Streak } from "@scholau/api";
import { celebrationPayload, emitStreakCelebration } from "@/lib/streak-celebration-bus";

/** Celebrate each completed activity using the confirmed streak. */
export function emitStreakCelebrationForActivity(
  owner: string | undefined,
  previous: Streak | undefined,
  next: Streak | undefined,
  activityKey: string,
): void {
  if (!owner || !next || !next.active_today || next.current < 1) return;
  emitStreakCelebration(owner, celebrationPayload(previous, next), activityKey);
}