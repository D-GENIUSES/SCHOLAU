import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScholAu",
    short_name: "ScholAu",
    description: SITE_DESCRIPTION,
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#0866E8",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/icons/app-white-on-blue-v1.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/app-white-on-blue-v1-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/app-white-on-blue-v1-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/app-white-on-blue-v1-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
