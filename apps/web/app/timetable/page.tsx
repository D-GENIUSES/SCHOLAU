import { TimetablePage } from "@/components/timetable/timetable-page";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { requireOnboardedSession } from "@/lib/session";

export default async function Page() {
  const session = await requireOnboardedSession("/timetable");
  if (session.kind === "unavailable") {
    return <ServiceUnavailable reference={session.reference} message={session.message} />;
  }
  return <TimetablePage />;
}
