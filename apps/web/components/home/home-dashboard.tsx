import type { HomeSummary } from "@scholau/api";
import { StudentFeed } from "./student-feed";

export function HomeDashboard({ summary, owner }: { summary: HomeSummary; owner: string }) {
  return <div className="mx-auto grid w-full max-w-3xl gap-6">
    <StudentFeed owner={owner} summary={summary} />
  </div>;
}

