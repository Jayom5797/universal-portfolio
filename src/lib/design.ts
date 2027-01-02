import type { Block, BlockDesign, Profile } from "@/lib/schema";

/**
 * Section design: the options, their names, and the small rules around them. The renderer, the editor controls and
 * Prism AI all read this file, so they agree on what a design can be.
 */

export const DEFAULT_DESIGN: BlockDesign = {
  background: "plain",
  align: "left",
  spacing: "regular",
  buttonStyle: "solid",
  buttonShape: "rounded",
  cardSize: "medium",
  cta: null,
};

export const BACKGROUND_LABEL: Record<BlockDesign["background"], string> = { plain: "Plain", tint: "Soft tint", accent: "Accent colour", contrast: "Contrast band" };
export const ALIGN_LABEL: Record<BlockDesign["align"], string> = { left: "Left", center: "Centred" };
export const SPACING_LABEL: Record<BlockDesign["spacing"], string> = { compact: "Compact", regular: "Regular", roomy: "Roomy" };
export const BUTTON_STYLE_LABEL: Record<BlockDesign["buttonStyle"], string> = { solid: "Solid", outline: "Outline", soft: "Soft" };
export const BUTTON_SHAPE_LABEL: Record<BlockDesign["buttonShape"], string> = { square: "Square", rounded: "Rounded", pill: "Pill" };
export const CARD_SIZE_LABEL: Record<BlockDesign["cardSize"], string> = { small: "Small", medium: "Medium", large: "Large" };

/** What each background looks like, in plain words, for the editor and for the model. */
export const BACKGROUND_HELP: Record<BlockDesign["background"], string> = {
  plain: "the page colour",
  tint: "a faint wash of the accent colour, a gentle break from the page",
  accent: "the accent colour with light text, a strong band that draws the eye",
  contrast: "the opposite of the page (dark on a light page, light on a dark one), a strong band",
};

/** A section's design with every missing value filled in. */
export function designOf(block: Pick<Block, "design">): BlockDesign {
  return { ...DEFAULT_DESIGN, ...(block.design ?? {}), cta: block.design?.cta ?? null };
}

/** Two designs are the same when every value matches, so "no design" equals the default design. */
export function sameDesign(a: Pick<Block, "design">, b: Pick<Block, "design">): boolean {
  const x = designOf(a);
  const y = designOf(b);
  return ([...Object.keys(DEFAULT_DESIGN), "variant", "auto"] as (keyof BlockDesign)[]).every((k) => JSON.stringify(x[k]) === JSON.stringify(y[k]));
}

/** A strong band is an accent or contrast background. They are used sparingly so a page keeps its rhythm. */
export const isStrongBand = (d: Pick<BlockDesign, "background">) => d.background === "accent" || d.background === "contrast";

/** Where a section's button can point. Only things the person already has. */
export interface CtaTarget { value: string; label: string; href: string }

export function ctaTargets(profile: Pick<Profile, "email" | "links">): CtaTarget[] {
  const out: CtaTarget[] = [];
  if (profile.email.trim()) out.push({ value: "email", label: `Email (${profile.email.trim()})`, href: `mailto:${profile.email.trim()}` });
  profile.links.forEach((l, i) => {
    if (l.url) out.push({ value: `link:${i}`, label: l.label || l.url, href: l.url });
  });
  return out;
}

/** The address a section's button opens, or null when its target no longer exists. */
export function ctaHref(cta: BlockDesign["cta"], profile: Pick<Profile, "email" | "links">): string | null {
  if (!cta) return null;
  return ctaTargets(profile).find((t) => t.value === cta.target)?.href ?? null;
}

/**
 * The data-attributes a section carries. Only values that differ from the default are written, so a section with
 * no design looks exactly as before. The hero keeps its own alignment option, so it takes no `align`.
 */
export function designAttrs(block: Pick<Block, "design">, hero = false): Record<string, string> {
  const d = designOf(block);
  const a: Record<string, string> = {};
  if (d.background !== "plain") a["data-band"] = d.background;
  if (d.spacing !== "regular") a["data-space"] = d.spacing;
  if (d.align !== "left" && !hero) a["data-align"] = d.align;
  if (d.buttonStyle !== "solid") a["data-btn"] = d.buttonStyle;
  if (d.buttonShape !== "rounded") a["data-shape"] = d.buttonShape;
  if (d.cardSize !== "medium") a["data-cards"] = d.cardSize;
  return a;
}
