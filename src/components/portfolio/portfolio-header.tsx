"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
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
 * while the page scrolls and marks the section being read. On a wide portfolio the links sit in the bar. On a narrow
 * one (a phone, or the editor's phone preview) they move into a menu that opens under the bar. The switch follows the
 * width of the portfolio itself (container queries), not the browser window. A portfolio with many sections can still have
 * more links than the bar holds at a width that is "wide": the bar then measures itself and switches to the menu, so the button
 * never leaves the screen.
 */
export function PortfolioHeader({ name, nav }: { name: string; nav: PageNav }) {
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const needed = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const ids = nav.items.map((i) => i.id).join("|");
  const hasMenu = nav.items.length > 1;

  // Where the links do not fit in the bar, use the menu. `needed` remembers how wide the bar must be for them to fit again.
  useLayoutEffect(() => {
    const row = bar.current?.querySelector<HTMLElement>(".pf-header-in");
    if (!row || !hasMenu) return;
    const check = () => {
      if (!compact) {
        const nav = row.querySelector<HTMLElement>(".pf-nav");
        // The links are right-aligned, so too many of them spill out to the left, where scrollWidth cannot see. Measure their span instead.
        const first = nav?.firstElementChild?.getBoundingClientRect();
        const last = nav?.lastElementChild?.getBoundingClientRect();
        if (nav && first && last && getComputedStyle(nav).display !== "none" && last.right - first.left > nav.clientWidth + 1) {
          needed.current = row.clientWidth + (last.right - first.left - nav.clientWidth);
          setCompact(true);
        }
      } else if (row.clientWidth >= needed.current + 4) setCompact(false);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(row);
    document.fonts?.ready.then(check).catch(() => {});
    return () => observer.disconnect();
  }, [compact, hasMenu, ids]);
  useEffect(() => {
    // The top section is watched too: while it is the one in view, no link is marked.
    const els = [nav.topId, ...ids.split("|")].filter((id): id is string => !!id).map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<string>();
    const pick = () => {
      // The first visible section in page order is the one being read.
      const first = els.find((e) => visible.has(e.id));
      if (first) setActive(first.id === nav.topId ? null : first.id);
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
  }, [ids, nav.topId]);

  // An open menu closes on Escape (focus goes back to its button) and on a click anywhere outside the bar.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (bar.current && !bar.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    scrollToSection(id);
  };
  const ctaClick = nav.cta?.internal ? go(nav.cta.href.slice(1)) : () => setOpen(false);

  return (
    <header className="pf-header" ref={bar} data-menu={hasMenu ? "" : undefined} data-compact={compact ? "" : undefined}>
      <div className="pf-container pf-header-in">
        <a href={nav.topId ? `#${nav.topId}` : "#"} className="pf-brand" onClick={(e) => { e.preventDefault(); setOpen(false); scrollToSection(nav.topId); }}>
          <span className="pf-brand-mark" aria-hidden="true">{initials(name)}</span>
          <span className="pf-brand-name">{name || "Your name"}</span>
            {/* Spoken after the name. The link has no aria-label of its own, so its name always starts with the text people see. */}
            <span className="sr-only">, back to the top</span>
        </a>
        {hasMenu ? (
          <nav className="pf-nav" aria-label="Sections">
            {nav.items.map((i) => (
              <a key={i.id} href={`#${i.id}`} onClick={go(i.id)} aria-current={active === i.id ? "location" : undefined} title={i.label}>{i.label}</a>
            ))}
          </nav>
        ) : null}
        {nav.cta ? <a href={nav.cta.href} className="pf-btn pf-header-btn" onClick={ctaClick}>{nav.cta.label}</a> : null}
        {hasMenu ? (
          <button ref={button} type="button" className="pf-menu-btn" aria-expanded={open} aria-controls={menuId} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((v) => !v)}>
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        ) : null}
      </div>
      {hasMenu && open ? (
        <div className="pf-menu" id={menuId}>
          <nav className="pf-container pf-menu-in" aria-label="Sections">
            {nav.items.map((i) => (
              <a key={i.id} href={`#${i.id}`} className="pf-menu-link" onClick={go(i.id)} aria-current={active === i.id ? "location" : undefined}>{i.label}</a>
            ))}
            {nav.cta ? <a href={nav.cta.href} className="pf-btn pf-menu-cta" onClick={ctaClick}>{nav.cta.label}</a> : null}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

/** "Back to top" for the footer. */
export function BackToTop({ topId }: { topId: string | null }) {
  if (!topId) return null;
  return <a href={`#${topId}`} className="pf-link" onClick={(e) => { e.preventDefault(); scrollToSection(topId); }}>Back to top</a>;
}
