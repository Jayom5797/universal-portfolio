import { getBlockDefinition } from "@/blocks/definitions";
import { hasItems } from "@/lib/ai/completeness";
import type { Block, PortfolioDoc } from "@/lib/schema";

/** The sections a page shows. Public pages hide sections with nothing in them; the editor preview shows them. */
export function shownBlocks(doc: PortfolioDoc, hideEmpty: boolean): Block[] {
  return doc.blocks.filter((b) => b.visible && (!hideEmpty || b.type === "hero" || b.type === "contact" || hasItems(b)));
}

export interface NavItem { id: string; label: string }

export interface PageNav {
  /** Links to the sections after the hero, in page order. */
  items: NavItem[];
  /** The first section, which the name in the header scrolls back to. */
  topId: string | null;
  /** The header button: the contact section when there is one, otherwise the person's email. */
  cta: { label: string; href: string; internal: boolean } | null;
}

/** Most links the header shows. More would crowd the bar, and every section is still on the page. */
export const MAX_NAV_ITEMS = 7;

const anchor = (b: Block) => `s-${b.id}`;

/**
 * What the page header shows, built only from the portfolio itself: section names the person already has, and an
 * address that is already in their profile. Nothing is invented.
 */
export function pageNav(doc: PortfolioDoc, hideEmpty: boolean): PageNav {
  const blocks = shownBlocks(doc, hideEmpty);
  const label = (b: Block) => b.title.trim() || getBlockDefinition(b.type)?.label || b.type;
  const items = blocks.filter((b) => b.type !== "hero").slice(0, MAX_NAV_ITEMS).map((b) => ({ id: anchor(b), label: label(b) }));
  const contact = blocks.find((b) => b.type === "contact");
  const email = doc.profile.email.trim();
  const cta = contact ? { label: "Get in touch", href: `#${anchor(contact)}`, internal: true }
    : email ? { label: "Get in touch", href: `mailto:${email}`, internal: false }
    : null;
  return { items, topId: blocks[0] ? anchor(blocks[0]) : null, cta };
}
