import Link from "next/link";
import { Logo } from "@/components/logo";
import { LEGAL_UPDATED, LEGAL_VERSION } from "@/lib/legal";
import "./policy.css";
export interface PolicySection { id: string; title: string; paragraphs: string[] }
export function PolicyLayout({ title, intro, sections, publication, compact = false }: { title: string; intro: string; sections: PolicySection[]; publication?: { effectiveDate: string; contact: string }; compact?: boolean }) {
  const contents = <ol>{sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{compact ? section.title.replace(/^\d+\.\s*/, "") : section.title}</a></li>)}</ol>;
  return <div className={`legal-page${compact ? " legal-compact" : ""}`}>
    <header className="legal-header"><Link href="/" aria-label="ScholAu home"><Logo /></Link><nav aria-label="Legal pages"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link></nav></header>
    <main id="main" tabIndex={-1} className="legal-main">
      <p className="legal-eyebrow">SCHOLAU · Legal</p><h1>{title}</h1><p className="legal-intro">{intro}</p>
      {publication ? <div className="legal-publication"><p>Effective date: {publication.effectiveDate}</p><p>Contact: <a href={`mailto:${publication.contact}`}>{publication.contact}</a></p></div> : title === "Privacy Policy" ? <aside className="legal-draft" aria-label="Policy date"><strong>Effective 22 October 2026 · Updated 28 October 2026</strong><p>SCHOLAU · Privacy contact: johnnwaokolo01@gmail.com</p></aside> : <aside className="legal-draft" aria-label="Draft status"><strong>Draft: not yet effective</strong><p>Terms remain under review. Under-18 registration remains closed until guardian verification is operational.</p><p>Last updated: {LEGAL_UPDATED} · Version: {LEGAL_VERSION}.</p></aside>}
      {compact ? <details className="legal-contents"><summary>On this page</summary><nav aria-label={`${title} sections`}>{contents}</nav></details> : <nav className="legal-contents" aria-label={`${title} sections`}><h2>On this page</h2>{contents}</nav>}
      {sections.map(section => <section className="legal-section" key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}><h2 id={`${section.id}-title`}>{section.title}</h2>{section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section>)}
      {!publication ? <aside className="legal-section"><h2>Legal references</h2><p><a href="https://ndpc.gov.ng/download/nigeria-data-protection-act-2023">Nigeria Data Protection Act 2023</a> · <a href="https://ndpc.gov.ng/wp-content/uploads/2025/03/NDP-ACT-GAID-2025-MARCH-20TH.pdf">2025 General Application and Implementation Directive</a> · <a href="https://ndpc.gov.ng/">Nigeria Data Protection Commission (NDPC)</a></p></aside> : null}
    </main>
    <footer className="legal-footer"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link><Link href="/home">Back to ScholAu</Link></footer>
  </div>;
}
