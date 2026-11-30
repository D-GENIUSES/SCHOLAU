import type { Metadata } from "next";
import { SITE_URL } from "./seo";

export const BRAND_PREVIEW = {
  url: `${SITE_URL}/opengraph-image?v=2`,
  width: 1200,
  height: 630,
  alt: "ScholAu — Study. Compete. Rise.",
};

export function socialMetadata(title: string, description: string, path: string, image = BRAND_PREVIEW): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", siteName: "ScholAu", title, description, url: `${SITE_URL}${path}`, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Plain, bounded text for image rendering; never includes answer data. */
export function previewText(input: string, limit = 220): string {
  const text = input
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)")
    .replace(/\\(?:left|right|displaystyle|textstyle)\b/g, "")
    .replace(/\\(times|cdot|div|leq|geq|neq|approx|infty|pi|theta|alpha|beta|mu|sigma|sum)\b/g,
      (_, name: string) => ({ times: "×", cdot: "·", div: "÷", leq: "≤", geq: "≥", neq: "≠", approx: "≈", infty: "∞", pi: "π", theta: "θ", alpha: "α", beta: "β", mu: "μ", sigma: "σ", sum: "Σ" })[name] ?? name)
    .replace(/\\(?:text|mathrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/\\[()[\]]|[$`*#{}]/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
  const chars = Array.from(text);
  if (chars.length <= limit) return text;
  const excerpt = chars.slice(0, limit - 1).join("");
  const boundary = excerpt.lastIndexOf(" ");
  return `${boundary > limit * 0.7 ? excerpt.slice(0, boundary) : excerpt}…`;
}
