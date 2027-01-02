"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { useAsset } from "@/components/portfolio/assets";
import { ctaHref, designAttrs, designOf } from "@/lib/design";
import type { AssetRef, Block, Profile, ThemeSettings } from "@/lib/schema";
import { bandPalette } from "@/lib/themes";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type D = Record<string, any>;
export type RenderProps = { block: Block; data: D; profile: Profile };

/**
 * The pieces every section is built from: the section wrapper with its design, and the small helpers for images, links and
 * empty states. They live here so the section renderers in blocks.tsx and the layout variants in variants.tsx share one
 * copy, and a variant can never draw a section differently from the rest of the page by accident.
 */

/** What a section needs from the page to draw its design: the theme (for its band colours) and the profile (for its button). */
export const PageCtx = createContext<{ theme: ThemeSettings; profile: Profile } | null>(null);

/** The attributes and inline colours that carry a section's design. A section with no design gets none. */
export function useSectionDesign(block: Block, hero = false): { attrs: Record<string, string>; style: CSSProperties | undefined; cta: { label: string; href: string } | null } {
  const page = useContext(PageCtx);
  const d = designOf(block);
  const band = page ? bandPalette(page.theme, d.background) : null;
  const href = page ? ctaHref(d.cta, page.profile) : null;
  return { attrs: designAttrs(block, hero), style: band ? (band as CSSProperties) : undefined, cta: d.cta && href ? { label: d.cta.label, href } : null };
}

/**
 * The wrapper of a section: anchor, heading, design, and the section's own button. `variant` is set only for a layout that
 * is not the section's default, so a section drawn the default way carries exactly the markup it always had.
 */
export function Section({ block, children, wide, variant }: { block: Block; children: ReactNode; wide?: boolean; variant?: string }) {
  const design = useSectionDesign(block);
  return (
    <section id={`s-${block.id}`} className="pf-section" style={design.style} {...design.attrs} data-variant={variant} aria-labelledby={block.title ? `h-${block.id}` : undefined}>
      <div className="pf-container" style={wide ? { maxWidth: "calc(var(--pf-width) + 8rem)" } : undefined}>
        {block.title ? <h2 id={`h-${block.id}`} className="pf-h2">{block.title}</h2> : null}
        {children}
        {design.cta ? <div className="pf-cta"><ExtLink href={design.cta.href} className="pf-btn">{design.cta.label}</ExtLink></div> : null}
      </div>
    </section>
  );
}

export function Img({ asset, alt, className, style }: { asset: AssetRef | null; alt: string; className?: string; style?: React.CSSProperties }) {
  const url = useAsset()(asset);
  if (!url) return null;
  // Portfolio images are signed storage URLs or bundled samples, which next/image is not set up for.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} style={style} loading="lazy" />;
}

export function ExtLink({ href, children, className, label }: { href: string; children: ReactNode; className?: string; label?: string }) {
  if (!href) return null;
  const external = /^https?:/i.test(href);
  return <a href={href} className={className} aria-label={label} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
}

export function Empty({ what }: { what: string }) {
  return <p className="pf-muted text-sm italic">No {what} yet.</p>;
}
/** An address as a person would read it: example.com/name, or the mail address for mailto links. */
export function displayUrl(url: string): string {
  if (/^mailto:/i.test(url)) return url.replace(/^mailto:/i, "").split("?")[0];
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "");
    return `${u.host.replace(/^www\./, "")}${path}`;
  } catch {
    return url;
  }
}

/** Text with blank lines between paragraphs, each paragraph keeping its own line breaks. */
export function Paragraphs({ text }: { text: string }) {
  if (!text) return null;
  return <div className="pf-prose">{text.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>;
}
/** The paragraphs of a text, for a layout that treats the first one differently. */
export const paragraphsOf = (text: string): string[] => (text ? text.split(/\n{2,}/) : []);
/** A row of small tags. Nothing is drawn for an empty list. */
export function Chips({ items, className = "" }: { items?: string[]; className?: string }) {
  if (!items?.length) return null;
  return <div className={`pf-chips flex flex-wrap gap-1.5 ${className}`.trim()}>{items.map((m, j) => <span key={j} className="pf-chip">{m}</span>)}</div>;
}
/** "2023 – 2025": the dates a person gave, with whatever is missing left out. */
export const dateSpan = (e: { start?: string; end?: string }): string => [e.start, e.end].filter(Boolean).join(" \u2013 ");
/**
 * Groups items by a text the person wrote (a year, a language, an audience). Groups appear in the order their first item
 * appears and items keep their order, so nothing is sorted or ranked. Items with no value go together under `fallback`.
 */
export function groupBy<T>(items: readonly T[], key: (item: T) => string | undefined, fallback: string): { name: string; items: T[] }[] {
  const groups: { name: string; items: T[] }[] = [];
  for (const item of items) {
    const name = (key(item) ?? "").trim() || fallback;
    const found = groups.find((g) => g.name === name);
    if (found) found.items.push(item); else groups.push({ name, items: [item] });
  }
  return groups;
}
