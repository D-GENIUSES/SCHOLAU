import { Bell, BookOpen, CircleHelp, FileText, GraduationCap, ShieldCheck, UserRound } from "lucide-react";

export const PROFILE_SETTINGS = [
  { id: "account", label: "Profile details", description: "Your name, photo and account information", icon: UserRound },
  { id: "academic", label: "Academic details", description: "University, department and level", icon: GraduationCap },
  { id: "courses", label: "Additional courses", description: "Request courses outside your programme", icon: BookOpen },
  { id: "notifications", label: "Notifications", description: "Choose the updates you receive", icon: Bell },
  { id: "security", label: "Security & privacy", description: "Password, visibility and account controls", icon: ShieldCheck },
  { id: "support", label: "Support", description: "Get help with your ScholAu account", icon: CircleHelp },
  { id: "legal", label: "Terms & privacy policy", description: "How ScholAu works and protects your data", icon: FileText },
] as const;

export type ProfileSettingsSection = (typeof PROFILE_SETTINGS)[number]["id"];
