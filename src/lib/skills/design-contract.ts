import { MAX_STRONG_BANDS } from "@/lib/ai/design-plan";
import { DEFAULT_DESIGN, sameDesign } from "@/lib/design";
import { blockDesign, type BlockDesign, type ThemeSettings } from "@/lib/schema";
import { motionOf, themeMap, themeStyle } from "@/lib/themes";
import { getDirection } from "./config";
import { OVERRIDE_KEYS, toDesignOptions } from "./schemas.mjs";
import type { OverrideValues } from "./types";

/**
 * The page-wide design contract: one typed view of the tokens a portfolio already has, so every section variant draws
 * from the same source and a page stays consistent. It is built from the existing theme system (themes.ts and
 * themeStyle), the existing section design defaults (design.ts) and the existing page-rhythm rules (design-plan.ts). It
 * adds no theme system of its own and stores nothing: the same theme settings always give the same contract.
 */

export type Density = "compact" | "balanced" | "spacious";
export type MotionIntensity = "none" | "subtle" | "expressive";

export interface DesignContract {
  schemaVersion: 1;
  /** The design direction: the registered one the theme names, else the theme itself (the four themes are the directions of a page with none). */
  direction: string;
  theme: ThemeSettings;
  color: {
    accent: string; accentPartner: string; onAccent: string;
    background: string; foreground: string; muted: string; card: string; border: string; soft: string; chipBackground: string; chipForeground: string;
  };
  typography: {
    headingFont: string; bodyFont: string; chipFont: string;
    h1Size: string; h2Size: string; headingWeight: string; headingTracking: string; h2Transform: string;
  };
  spacing: {
    /** Vertical padding of a section at regular spacing. */
    section: string;
    /** How the section spacing options scale it; mirrors the [data-space] rules in globals.css. */
    scale: { compact: number; regular: number; roomy: number };
  };
  layout: { width: string };
  shape: { radius: string; card: { border: string; shadow: string } };
  density: Density;
  button: { style: BlockDesign["buttonStyle"]; shape: BlockDesign["buttonShape"] };
  motion: { intensity: MotionIntensity; respectsReducedMotion: true };
  /** The image treatment of the direction, or "natural" when the page has none. */
  image: string;
  rhythm: { maxStrongBands: number; noAdjacentStrongBands: true; noAdjacentTints: true };
}

/** Mirrors `.pf-section[data-space]` in globals.css. A test reads the stylesheet to keep the two equal. */
export const SPACING_SCALE = { compact: 0.6, regular: 1, roomy: 1.4 } as const;

/**
 * What a single section may change. Everything else in the contract is page-wide: a section cannot pick its own fonts,
 * colours, corner radius, width, card treatment or motion. The list is the override vocabulary of the AI decision.
 */
export const SECTION_OVERRIDABLE: readonly string[] = OVERRIDE_KEYS;

export const PAGE_WIDE: readonly (keyof DesignContract)[] = ["direction", "theme", "color", "typography", "spacing", "layout", "shape", "motion", "rhythm"];

export function canSectionOverride(property: string): boolean {
  return SECTION_OVERRIDABLE.includes(property);
}

const EXPRESSIVE = new Set(["cinematic", "stagger"]);
function intensityOf(settings: ThemeSettings): MotionIntensity {
  const id = motionOf(settings);
  if (!id) return "subtle";
  if (id === "still") return "none";
  return EXPRESSIVE.has(id) ? "expressive" : "subtle";
}
function densityOf(space: string): Density {
  const rem = parseFloat(space);
  if (!Number.isFinite(rem)) return "balanced";
  return rem < 4 ? "compact" : rem > 5.2 ? "spacious" : "balanced";
}

/** The contract for a theme, mode and accent. Pure and deterministic. */
export function contractFor(settings: ThemeSettings): DesignContract {
  const t = themeStyle(settings) as Record<string, string>;
  const def = themeMap[settings.id] ?? themeMap.minimal;
  const dir = getDirection(settings.direction);
  return {
    schemaVersion: 1,
    direction: getDirection(settings.direction)?.id ?? def.id,
    theme: { id: def.id, mode: settings.mode, accent: settings.accent },
    color: {
      accent: t["--pf-accent"], accentPartner: t["--pf-accent-2"], onAccent: t["--pf-accent-fg"],
      background: t["--pf-bg"], foreground: t["--pf-fg"], muted: t["--pf-muted"], card: t["--pf-card"], border: t["--pf-border"],
      soft: t["--pf-soft-bg"], chipBackground: t["--pf-chip-bg"], chipForeground: t["--pf-chip-fg"],
    },
    typography: {
      headingFont: t["--pf-font-heading"], bodyFont: t["--pf-font-body"], chipFont: t["--pf-font-chip"],
      h1Size: t["--pf-h1-size"], h2Size: t["--pf-h2-size"], headingWeight: t["--pf-heading-weight"], headingTracking: t["--pf-heading-tracking"], h2Transform: t["--pf-h2-transform"],
    },
    spacing: { section: t["--pf-space"], scale: { ...SPACING_SCALE } },
    layout: { width: t["--pf-width"] },
    shape: { radius: t["--pf-radius"], card: { border: t["--pf-card-border"], shadow: t["--pf-card-shadow"] } },
    density: getDirection(settings.direction)?.config.density ?? densityOf(t["--pf-space"]),
    button: { style: dir?.config.button.style ?? DEFAULT_DESIGN.buttonStyle, shape: dir?.config.button.shape ?? DEFAULT_DESIGN.buttonShape },
    motion: { intensity: intensityOf(settings), respectsReducedMotion: true },
    image: dir?.config.image ?? "natural",
    rhythm: { maxStrongBands: MAX_STRONG_BANDS, noAdjacentStrongBands: true, noAdjacentTints: true },
  };
}

/**
 * The section design a variant and its accepted overrides amount to, in the existing section design options.
 * `plain` is true when it equals the default look, which is how a section with no design behaves today.
 * Nothing is saved: Phase 1 only computes it.
 */
export function resolveSectionDesign(variantDefaults: OverrideValues, overrides: OverrideValues = {}): { design: BlockDesign; plain: boolean } {
  const design = blockDesign.parse({ ...toDesignOptions(variantDefaults), ...toDesignOptions(overrides) });
  return { design, plain: sameDesign({ design }, {}) };
}
