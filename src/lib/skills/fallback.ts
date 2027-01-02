import { toDesignOptions } from "./schemas.mjs";
import { compatibleVariants, skillForSection, type SelectionFilter } from "./selector";
import type { CatalogVariant, LegacyDecision, OverrideValues, ResolvedDecision } from "./types";

/**
 * Safe answers for when a skill, a variant or a decision is missing, invalid or not compatible. A section with no
 * registered skill stays exactly as it is today ("legacy"); a section with a skill falls back to that skill's default
 * variant, which is the look the section has now.
 */

export function legacyDecision(section: string, problems: string[] = []): LegacyDecision {
  return { section, variantId: null, source: "legacy", problems };
}

/** The decision that amounts to "use this variant with these overrides". */
export function decisionForVariant(section: string, variant: CatalogVariant, source: ResolvedDecision["source"], overrides: OverrideValues = {}, problems: string[] = []): ResolvedDecision {
  return { section, variantId: variant.id, overrides, design: toDesignOptions({ ...variant.defaults, ...overrides }), source, problems };
}

/** The skill's default variant if it is compatible, otherwise the first compatible one; legacy when there is none. */
export function fallbackDecision(filter: SelectionFilter, problems: string[] = []): ResolvedDecision | LegacyDecision {
  const skill = skillForSection(filter.section);
  if (!skill) return legacyDecision(filter.section, [...problems, "this section has no skill yet, so its current look is kept"]);
  const menu = compatibleVariants(filter);
  const chosen = menu.find((v) => v.id === skill.fallbackVariant) ?? menu[0];
  if (!chosen) return legacyDecision(filter.section, [...problems, "no variant is compatible with this profession and direction, so the current look is kept"]);
  return decisionForVariant(filter.section, chosen, "fallback", {}, problems);
}

/**
 * Which variant an existing section is showing, for code that reads a saved portfolio. The order is fixed:
 *   1. the design.variant field (used by the projects and contact sections; hero does not read it yet),
 *   2. the layout already stored in the section's data (`data.layout` on a hero), through each variant's `legacyLayout`,
 *   3. the skill's default variant, which is the look sections have today.
 * Null when the section type has no skill.
 */
export { resolveVariantId } from "./resolve-variant";
