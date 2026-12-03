import type { QueryClient } from "@tanstack/react-query";
import { qk, type HomeSummary, type ScholauApi } from "@scholau/api";
import { emitStreakCelebrationForActivity } from "./emit-streak-celebration";

/** Read the confirmed streak only after the activity has been saved successfully. */
export async function celebrateActivity(api: ScholauApi, qc: QueryClient, activityKey: string, owner?: string): Promise<void> {
  const previous = qc.getQueryData<HomeSummary>(qk.home())?.streak;
  const [home, profile] = await Promise.all([api.getHomeSummary(), owner ? Promise.resolve({ id: owner }) : api.getMyProfile()]);
  qc.setQueryData(qk.home(), home);
  void qc.invalidateQueries({ queryKey: qk.profile() });
  emitStreakCelebrationForActivity(profile.id, previous, home.streak, activityKey);
}
