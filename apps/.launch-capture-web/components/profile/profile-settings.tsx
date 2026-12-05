"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { Profile } from "@scholau/api";
import type { RegistrationAcademicInput } from "@scholau/core";
import { Button } from "@/components/ui/button";
import { LegalLinks } from "@/components/legal-links";
import { ReportDialog } from "@/components/report-dialog";
import { AcademicDetailsCard } from "./academic-details-card";
import { AccountDeletionDialog } from "./account-deletion-dialog";
import { CourseRequests } from "./course-requests";
import { PROFILE_SETTINGS, type ProfileSettingsSection } from "./profile-navigation";

const NotificationSettings = dynamic(() => import("@/components/notifications/notification-settings").then(m => m.NotificationSettings));
export function ProfileSettings({ section, profile: p, registration, email, onClose, onEdit }: { section: ProfileSettingsSection; profile: Profile; registration: RegistrationAcademicInput | null; email: string | null; onClose: () => void; onEdit: () => void }) {
  const heading = PROFILE_SETTINGS.find(item => item.id === section)!.label;
  return <>
    <header className="ps-top"><div className="ps-settings-heading"><Button autoFocus variant="ghost" size="icon" aria-label="Back to profile" onClick={onClose}><ArrowLeft aria-hidden /></Button><h1>{heading}</h1></div></header>
    <section className="ps-settings-content" aria-label={heading}>
      {section === "account" ? <><dl className="ps-account-details"><div><dt>Display name</dt><dd>{p.display_name}</dd></div><div><dt>Username</dt><dd>{p.username || p.display_name}</dd></div><div><dt>Email</dt><dd>{email ?? "Not available"}</dd></div></dl><Button variant="outline" size="sm" onClick={onEdit}>Edit profile</Button></> : null}
      {section === "academic" ? <AcademicDetailsCard academic={p.academic} registration={registration} /> : null}
      {section === "courses" ? <CourseRequests /> : null}
      {section === "notifications" ? <NotificationSettings owner={p.id} /> : null}
      {section === "security" ? <div className="space-y-5"><Link href="/change-password" className="ps-settings-row">Change password <ChevronRight aria-hidden /></Link><div><h2>Leaderboard visibility</h2><p className="ps-muted">{p.leaderboard_visible ? "Your profile appears on leaderboards." : "Your profile is hidden from leaderboards."}</p><Button variant="link" onClick={onEdit}>Manage visibility</Button></div><div className="border-t border-line pt-4"><AccountDeletionDialog /></div></div> : null}
      {section === "support" ? <div className="space-y-4"><Button asChild variant="outline" size="sm"><Link href="/home?tour=1">Show me around</Link></Button><ReportDialog targetType="technical" triggerLabel="Contact support" title="Contact support" />{p.roles.includes("admin") ? <Button asChild variant="outline"><Link href="/admin">Admin</Link></Button> : null}</div> : null}
      {section === "legal" ? <LegalLinks /> : null}
    </section>
  </>;
}
