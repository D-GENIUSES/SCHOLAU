import type { Metadata, Viewport } from "next";
import { PolicyLayout } from "@/components/legal/policy-layout";
import { termsSections, termsIntro, termsEffectiveDate, termsContact } from "@/lib/policy-content";
export const metadata: Metadata = { title: "Terms of Use", description: "ScholAU Terms of Use covering accounts, learning, information handling, fair competition and user responsibilities.", alternates: { canonical: "https://scholau.com/terms" }, robots: { index: true, follow: true } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, userScalable: true };
export default function TermsPage() { return <PolicyLayout title="Terms of Use" intro={termsIntro} sections={termsSections} publication={{ effectiveDate: termsEffectiveDate, contact: termsContact }} compact />; }
