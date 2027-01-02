import { variantIndex } from "./generated/variants.generated";

/**
 * Which layout a section is drawn with. The order is fixed: the design.variant field, then the layout saved in the
 * section's own data (the hero's split and center, through each variant's legacyLayout), then the section's default.
 * Null when the section type has no layouts. It reads only the small generated index, not the catalog, so drawing a page
 * never loads the catalog.
 */
export function resolveVariantId(input: { section: string; variantField?: unknown; dataLayout?: unknown }): string | null {
  const entry = Object.hasOwn(variantIndex, input.section) ? variantIndex[input.section] : undefined;
  if (!entry) return null;
  if (typeof input.variantField === "string" && entry.variants.includes(input.variantField)) return input.variantField;
  if (typeof input.dataLayout === "string" && entry.legacy && Object.hasOwn(entry.legacy, input.dataLayout)) return entry.legacy[input.dataLayout];
  return entry.fallback;
}
