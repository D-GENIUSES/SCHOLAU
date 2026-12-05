import type { Streak } from "@scholau/api";
import { celebrationPayload, emitStreakCelebration, streakAdvanced } from "@/lib/streak-celebration-bus";

/** Celebrate the first confirmed activity of the day across all activity types. */
export function emitStreakCelebrationForActivity(
  owner: string | undefined,
  previous: Streak | undefined,
  next: Streak | undefined,
  activityKey: string,
): void {
  if (!owner || !next || !streakAdvanced(previous, next)) return;
  emitStreakCelebration(owner, celebrationPayload(previous, next), activityKey);
}
