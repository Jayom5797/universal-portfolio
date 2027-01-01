"use client";

import { useEffect, useState } from "react";
import type { PageNav } from "@/lib/nav";

/** Scrolls to a section by id. Works in the public page and inside the editor preview, wherever the scrolling happens. */
export function scrollToSection(id: string | null) {
  if (!id) return;
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1);
  return letters.map((w) => Array.from(w)[0]?.toUpperCase() ?? "").join("") || "P";
}

/**
 * The bar at the top of a portfolio: the person's name, links to their sections, and one button. It sticks to the top
 * while the page scrolls and marks the section being read. It is laid out with container queries, so the editor's
 * phone preview gets the narrow layout too.
 */
export function PortfolioHeader({ name, nav }: { name: string; nav: PageNav }) {
  const [active, setActive] = useState<string | null>(null);
  const ids = nav.items.map((i) => i.id).join("|");

  useEffect(() => {
    const els = ids.split("|").filter(Boolean).map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const pick = () => {
      // The first visible section in page order is the one being read.
      const first = els.find((e) => visible.has(e.id));
      if (first) setActive(first.id);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id);
        else visible.delete(e.target.id);
      }
      pick();
    }, { rootMargin: "-20% 0px -55% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids]);

  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); scrollToSection(id); };

  return (
    <header className="pf-header">
      <div className="pf-container pf-header-in">
        <a href={nav.topId ? `#${nav.topId}` : "#"} className="pf-brand" onClick={(e) => { e.preventDefault(); scrollToSection(nav.topId); }} aria-label={`${name || "Portfolio"}, back to the top`}>
          <span className="pf-brand-mark" aria-hidden="true">{initials(name)}</span>
          <span className="pf-brand-name">{name || "Your name"}</span>
        </a>
        {nav.items.length > 1 ? (
          <nav className="pf-nav" aria-label="Sections">
            {nav.items.map((i) => (
              <a key={i.id} href={`#${i.id}`} onClick={go(i.id)} aria-current={active === i.id ? "location" : undefined} title={i.label}>{i.label}</a>
            ))}
          </nav>
        ) : null}
        {nav.cta ? (
          <a href={nav.cta.href} className="pf-btn pf-header-btn" onClick={nav.cta.internal ? go(nav.cta.href.slice(1)) : undefined}>{nav.cta.label}</a>
        ) : null}
      </div>
    </header>
  );
}

/** "Back to top" for the footer. */
export function BackToTop({ topId }: { topId: string | null }) {
  if (!topId) return null;
  return <a href={`#${topId}`} className="pf-link" onClick={(e) => { e.preventDefault(); scrollToSection(topId); }}>Back to top</a>;
}
