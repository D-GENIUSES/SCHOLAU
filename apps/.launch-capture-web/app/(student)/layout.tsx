import type { ReactNode } from "react";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { AppShell } from "@/components/shell/app-shell";
import { requireOnboardedSession } from "@/lib/session";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const session = await requireOnboardedSession("/home");
  if (session.kind === "unavailable") return <ServiceUnavailable reference={session.reference} message={session.message} />;
  return (
    <AppShell key={session.userId} userId={session.userId} initialProfile={session.profile} isAdmin={session.profile.roles.includes("admin")}>
      {children}
    </AppShell>
  );
}
