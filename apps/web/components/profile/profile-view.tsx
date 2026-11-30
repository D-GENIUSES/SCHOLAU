"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Award, BookOpen, Building2, ChevronRight, GraduationCap, Swords, Users } from "lucide-react";
import { useFriends, useProfile } from "@scholau/api/react";
import { formatNumber, formatStreak, NIGERIAN_UNIVERSITIES, xpProgress, type RegistrationAcademicInput } from "@scholau/core";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/misc";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { StreakFlame } from "@/components/icons/streak-flame";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ProfileOverview, ProfileBadges } from "./profile-panels";
import { PROFILE_SETTINGS, type ProfileSettingsSection } from "./profile-navigation";
import styles from "./profile-view.module.css";

const ProfileSettings = dynamic(() => import("./profile-settings").then(m => m.ProfileSettings));
const ProfileEditForm = dynamic(() => import("./profile-edit-form").then(m => m.ProfileEditForm));
const ProfileFriends = dynamic(() => import("./profile-friends").then(m => m.ProfileFriends));
const shortcuts = [
  { id: "overview", label: "Learning activity", icon: BookOpen },
  { id: "badges", label: "Badges", icon: Award },
  { id: "friends", label: "Friends", icon: Users },
] as const;
type LearningView = (typeof shortcuts)[number]["id"];
type View = "profile" | LearningView | ProfileSettingsSection;

export function ProfileView({ registration = null, email = null }: { registration?: RegistrationAcademicInput | null; email?: string | null }) {
  const [view, setView] = useState<View>("profile");
  const [editOpen, setEditOpen] = useState(false);
  const opener = useRef("");
  const editOpener = useRef<HTMLElement | null>(null);
  const profile = useProfile();
  const friends = useFriends();
  const requestCount = friends.data?.people.filter(p => p.state === "pending" && p.incoming).length ?? 0;
  const openView = (next: Exclude<View, "profile">) => { opener.current = `profile-open-${next}`; setView(next); };
  const closeView = () => {
    setView("profile");
    requestAnimationFrame(() => document.getElementById(opener.current)?.focus());
  };
  const openEdit = () => { editOpener.current = document.activeElement as HTMLElement; setEditOpen(true); };
  if (profile.isPending) return <LoadingState variant="profile" label="Loading your profile…" lines={3} />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;
  const p = profile.data;
  const progress = xpProgress(p.xp_total);
  const university = p.academic?.university.name ?? NIGERIAN_UNIVERSITIES.find(item => item.value === registration?.universitySlug)?.label;
  const academicLine = [p.academic?.department.name ?? registration?.department, p.academic?.level.label].filter(Boolean).join(" · ");
  const learningView = shortcuts.find(item => item.id === view);
  return <Dialog open={editOpen} onOpenChange={setEditOpen}>
    <div className={`profile-simple ${styles.hub}`}>
      {view === "profile" ? <>
        <section className={styles.hero} aria-label="Your profile">
          <div className={styles.cover}><span>My profile</span><Link href={`/people/${p.id}`} className={styles.publicLink}>Public profile <ArrowUpRight size={16} aria-hidden /></Link></div>
          <div className={styles.identity}>
            <div className={styles.avatarRow}>
              <Link href={`/people/${p.id}`} aria-label="View your public profile" className={styles.avatar}><Avatar name={p.display_name} path={p.avatar_path} size={88} eager /></Link>
              <Button variant="outline" size="sm" className={styles.edit} onClick={openEdit}>Edit profile</Button>
            </div>
            <div className={styles.name}><h1>{p.display_name}</h1>{p.username ? <p>@{p.username}</p> : null}</div>
            {university || academicLine ? <div className={styles.academic}>
              {university ? <p><Building2 size={17} aria-hidden /><span>{university}</span></p> : null}
              {academicLine ? <p><GraduationCap size={18} aria-hidden /><span>{academicLine}</span></p> : null}
            </div> : null}
          </div>
        </section>
        <section className={styles.progressSection} aria-labelledby="profile-progress-heading">
          <h2 id="profile-progress-heading" className={styles.sectionTitle}>Learning progress</h2>
          <div className={styles.progressCard}>
            <div className={styles.progressHeading}><span className={styles.levelIcon}><GraduationCap size={25} aria-hidden /></span><div><span className={styles.eyebrow}>Keep growing</span><h3>Level {progress.level}</h3></div><div className={styles.totalXp} data-profile-xp><strong>{formatNumber(p.xp_total)}</strong><span>Total XP</span></div></div>
            <div className={styles.progressNumbers}><span>{formatNumber(progress.earned)} / {formatNumber(progress.required)} XP</span><span>Level {progress.level + 1}</span></div>
            <Progress value={100 * progress.earned / progress.required} label={`Progress to level ${progress.level + 1}`} className={styles.progressBar} />
            <p className={styles.nextLevel}>{formatNumber(progress.required - progress.earned)} XP to your next level</p>
            <div className={styles.stats}>
              <div><StreakFlame active={p.streak.active_today} size={20} /><strong>{formatStreak(p.streak.current)}</strong><span>Current streak</span></div>
              <div><BookOpen size={19} aria-hidden /><strong>{formatNumber(p.learning_totals.lessons_completed)}</strong><span>Lessons completed</span></div>
              <div><Swords size={19} aria-hidden /><strong>{formatNumber(p.learning_totals.battles_completed)}</strong><span>Battles completed</span></div>
            </div>
          </div>
        </section>
        <nav aria-label="Your learning" className={styles.shortcuts}>{shortcuts.map(item => <button id={`profile-open-${item.id}`} type="button" key={item.id} onClick={() => openView(item.id)}>
          <span className={styles.shortcutIcon}><item.icon size={21} aria-hidden />{item.id === "friends" && requestCount > 0 ? <span className={styles.requestCount} aria-hidden>{requestCount}</span> : null}</span>
          <span>{item.label}{item.id === "friends" && requestCount > 0 ? <span className="sr-only"> ({requestCount})</span> : null}</span>
        </button>)}</nav>
        <section className={styles.settings} aria-labelledby="profile-settings-heading">
          <h2 id="profile-settings-heading" className={styles.sectionTitle}>Settings</h2>
          <nav aria-label="Account settings">{PROFILE_SETTINGS.map(item => <button id={`profile-open-${item.id}`} className={styles.settingsRow} type="button" key={item.id} onClick={() => openView(item.id)}>
            <span className={styles.settingIcon}><item.icon size={21} aria-hidden /></span><span className={styles.settingCopy}><strong>{item.label}</strong><span>{item.description}</span></span><ChevronRight size={18} aria-hidden />
          </button>)}</nav>
          <div className={styles.signout}><SignOutButton variant="ghost" size="sm" /></div>
        </section>
      </> : learningView ? <>
        <header className="ps-top"><div className="ps-settings-heading"><Button autoFocus variant="ghost" size="icon" aria-label="Back to profile" onClick={closeView}><ArrowLeft aria-hidden /></Button><h1>{learningView.label}</h1></div></header>
        <section className="ps-body" aria-label={learningView.label}>
          {view === "overview" ? <ProfileOverview /> : view === "badges" ? <ProfileBadges /> : <div className="ps-friends"><ProfileFriends /></div>}
        </section>
      </> : <ProfileSettings section={view as ProfileSettingsSection} profile={p} registration={registration} email={email} onEdit={openEdit} onClose={closeView} />}
    </div>
    <DialogContent onCloseAutoFocus={event => { event.preventDefault(); editOpener.current?.focus(); }}><DialogTitle>Edit profile</DialogTitle><DialogDescription>Update your photo, display name, username and leaderboard visibility.</DialogDescription>{editOpen ? <ProfileEditForm key={p.id} profile={p} /> : null}</DialogContent>
  </Dialog>;
}
