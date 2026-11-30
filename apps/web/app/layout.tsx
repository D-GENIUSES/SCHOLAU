import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { OfflineIndicator } from "@/components/offline-indicator";
import { ViewportLock } from "@/components/viewport-lock";
import { SplashGate } from "@/components/shell/splash-gate";
import { getAppVersion } from "@/lib/app-version";
import { LAUNCH_BOOTSTRAP } from "@/lib/launch-session.mjs";
import { startupImages } from "@/lib/startup-images";
import { Providers } from "./providers";
import "./globals.css";
import { adsensePublisher } from "@/lib/adsense";
import { SITE_URL } from "@/lib/seo";
import { socialMetadata } from "@/lib/social-preview";

export const metadata: Metadata = {
  title: { default: "ScholAu", template: "%s · ScholAu" },
  description: "Explore free Adeleke university study notes and past questions for all your courses, alongside other tools",
  applicationName: "ScholAu",
  manifest: "/manifest.webmanifest",
  metadataBase: new URL(SITE_URL),
  verification: { google: "-pTEF3WmHVIBlSQ5aZ7fS2rEyPDtTjB1iO8KpiGIYjY" },
  other: adsensePublisher ? { "google-adsense-account": adsensePublisher } : undefined,
  robots: { index: false, follow: true },
  ...socialMetadata("ScholAu", "Explore free Adeleke university study notes and past questions for all your courses, alongside other tools", "/"),
  appleWebApp: {
    capable: true,
    title: "ScholAu",
    statusBarStyle: "default",
    startupImage: startupImages.map(({ url, media }) => ({ url: `${url}?v=8`, media })),
  },
  icons: {
    icon: [{ url: "/icons/app-white-on-blue-v1-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/app-white-on-blue-v1-180.png", sizes: "180x180", type: "image/png" }],
  },
};

// Keep the installed app at its native scale.
export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Browser extensions may add attributes to <html> before React hydrates.
    <html lang="en" suppressHydrationWarning style={{ backgroundColor: "#ffffff" }}>
      <head>
        <style>{'[data-scholau-splash="blue-orbit"]{display:none}html[data-scholau-launch="cold"],html[data-scholau-launch="cold"] body{background:#0866e8!important}html[data-scholau-launch="cold"] [data-scholau-splash="blue-orbit"]{display:grid}'}</style>
        <script dangerouslySetInnerHTML={{ __html: LAUNCH_BOOTSTRAP }} />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-control focus:bg-surface-card focus:px-4 focus:py-3 focus:font-semibold focus:text-brand-primary focus:shadow-raised"
        >
          Skip to main content
        </a>
        <SplashGate>
          <Providers appVersion={getAppVersion()}>
            <ViewportLock />
            <OfflineIndicator />
            {children}
          </Providers>
        </SplashGate>
      </body>
    </html>
  );
}
