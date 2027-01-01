import { DEFAULT_DESIGN, ctaTargets, designOf, isStrongBand } from "@/lib/design";
import { designBackgrounds, type Block, type BlockDesign, type PortfolioDoc } from "@/lib/schema";

/**
 * The rules that make an AI-chosen design safe. The model only picks from fixed options. This file decides whether
 * the pick is allowed, and corrects it when it is not, so the page keeps its rhythm and no button points anywhere new.
 */

/** Most strong bands (accent or contrast) one page may have. */
export const MAX_STRONG_BANDS = 2;

/** How the page looks around one section. */
export interface DesignNeighbours {
  before: BlockDesign | null;
  after: BlockDesign | null;
  /** Strong bands elsewhere on the page. */
  strongElsewhere: number;
}

export function neighboursOf(doc: PortfolioDoc, block: Block): DesignNeighbours {
  const visible = doc.blocks.filter((b) => b.visible || b.id === block.id);
  const i = visible.findIndex((b) => b.id === block.id);
  return {
    before: i > 0 ? designOf(visible[i - 1]) : null,
    after: i >= 0 && i < visible.length - 1 ? designOf(visible[i + 1]) : null,
    strongElsewhere: visible.filter((b) => b.id !== block.id && isStrongBand(designOf(b))).length,
  };
}

/** What each kind of section usually wants, in plain words, for the model and for the rule-based fallback. */
export const DESIGN_HINTS: Record<string, string> = {
  hero: "The first thing seen. Roomy spacing suits it. It has its own buttons, so give it no section button.",
  about: "Plain reading text. Plain or a soft tint, left aligned, so it stays easy to read.",
  text: "Plain reading text. Plain or a soft tint, left aligned.",
  skills: "Short chips. A soft tint or plain works well. Centred is fine.",
  projects: "A grid of cards. Plain or tint. Large cards for few projects, small cards for many.",
  caseStudy: "Long reading. Plain, left aligned, regular or roomy spacing.",
  experience: "A timeline. Plain, left aligned.",
  education: "A short list. Plain or tint, compact is fine.",
  achievements: "Short highlights. A soft tint or plain works well.",
  repos: "A grid of cards. Plain or tint. Small or medium cards.",
  equipment: "A grid of cards. Plain or tint.",
  model3d: "A viewer. Plain, regular or roomy spacing.",
  gallery: "Images. Plain or contrast, roomy spacing, large cards.",
  document: "A file to open. Plain or tint.",
  chart: "A chart. Plain, regular spacing.",
  publications: "A list. Plain, left aligned.",
  resources: "A list of links. Plain or tint.",
  testimonials: "Quotes. A soft tint or contrast band, centred, large cards.",
  links: "A few links. Plain or tint, centred is fine.",
  contact: "The last call to act. An accent band, centred, roomy, with a button to the email suits it.",
};

export function designHint(type: string): string {
  return DESIGN_HINTS[type] ?? "Choose what keeps the section easy to read.";
}

/** A label for a button is a few plain words. It is never a web address. */
export function plainLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s || s.length > 40) return null;
  if (/https?:|www\.|@|\.[a-z]{2,}\b|[<>{}]/i.test(s)) return null;
  return s;
}

export interface DesignCheck {
  design: BlockDesign;
  /** Plain sentences about what the rules changed in the proposal. */
  adjusted: string[];
}

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
};

/**
 * Turns a proposal (from the model or the rules) into a design the page may use. Unknown words become the default,
 * a button must point at the person's own email or link, and strong bands are kept apart and rare.
 */
export function checkDesign(doc: PortfolioDoc, block: Block, raw: unknown): DesignCheck {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const adjusted: string[] = [];
  const base = DEFAULT_DESIGN;
  const d: BlockDesign = {
    background: pick(r.background, designBackgrounds, base.background),
    align: pick(r.align, ["left", "center"] as const, base.align),
    spacing: pick(r.spacing, ["compact", "regular", "roomy"] as const, base.spacing),
    buttonStyle: pick(r.buttonStyle, ["solid", "outline", "soft"] as const, base.buttonStyle),
    buttonShape: pick(r.buttonShape, ["square", "rounded", "pill"] as const, base.buttonShape),
    cardSize: pick(r.cardSize, ["small", "medium", "large"] as const, base.cardSize),
    cta: null,
  };

  const cta = r.cta && typeof r.cta === "object" ? (r.cta as Record<string, unknown>) : null;
  if (cta) {
    const label = plainLabel(cta.label);
    const target = typeof cta.target === "string" ? cta.target.trim() : "";
    const exists = ctaTargets(doc.profile).some((t) => t.value === target);
    if (block.type === "hero") adjusted.push("The hero keeps its own buttons, so no extra button was added.");
    else if (!exists) adjusted.push("A button was dropped because it pointed somewhere that is not in your profile.");
    else if (!label) adjusted.push("A button was dropped because its label was not plain words.");
    else d.cta = { label, target };
  }

  const n = neighboursOf(doc, block);
  if (isStrongBand(d)) {
    if ((n.before && isStrongBand(n.before)) || (n.after && isStrongBand(n.after))) {
      d.background = "tint";
      adjusted.push("A strong band next to another strong band was changed to a soft tint.");
    } else if (n.strongElsewhere >= MAX_STRONG_BANDS) {
      d.background = "tint";
      adjusted.push(`A page keeps at most ${MAX_STRONG_BANDS} strong bands, so this one became a soft tint.`);
    }
  }
  // Checked last, because the strong-band rules above can also turn a section into a tint.
  if (d.background === "tint" && (n.before?.background === "tint" || n.after?.background === "tint")) {
    // A page of tints reads as one flat colour. Alternate with the page colour so each section stays distinct.
    d.background = "plain";
    adjusted.push("Two soft tints in a row were avoided so the sections stay distinct.");
  }
  return { design: d, adjusted };
}

/** A sensible design from the section's type alone, used when the model cannot be reached or gives an unusable answer. */
export function fallbackDesign(doc: PortfolioDoc, block: Block): DesignCheck {
  const emailTarget = ctaTargets(doc.profile).find((t) => t.value === "email");
  const byType: Record<string, Partial<BlockDesign>> = {
    hero: { spacing: "roomy" },
    skills: { background: "tint", align: "center" },
    achievements: { background: "tint" },
    education: { background: "tint", spacing: "compact" },
    testimonials: { background: "tint", align: "center", cardSize: "large" },
    gallery: { spacing: "roomy", cardSize: "large" },
    links: { align: "center" },
    contact: { background: "accent", align: "center", spacing: "roomy", buttonShape: "pill", cta: emailTarget ? { label: "Get in touch", target: "email" } : null },
  };
  return checkDesign(doc, block, { ...DEFAULT_DESIGN, ...(byType[block.type] ?? {}) });
}

