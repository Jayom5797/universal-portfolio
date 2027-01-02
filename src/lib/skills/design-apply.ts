import { DEFAULT_DESIGN, designOf, sameDesign } from "@/lib/design";
import type { Block, BlockDesign } from "@/lib/schema";
import { OVERRIDE_SPEC } from "./schemas.mjs";
import { resolveVariantId } from "./resolve-variant";
import { getVariant, skillForSection } from "./selector";

/**
 * How a layout choice is applied to a section's design. The manual Layout control, the Regenerate design flow and the
 * chat operation all go through these functions, so a layout is stored, checked and cleared in one way: in
 * `design.variant`, only for a layout registered for that section. Client-safe: it reads the catalog and nothing else.
 */
export interface LayoutChoice {
  id: string;
  name: string;
  summary: string;
  whenToUse: string;
  /** The layout the section has when none is chosen. */
  isDefault: boolean;
}

/** The layouts of a section, its default first. Empty for a section type with no layouts. */
export function layoutChoices(section: string): LayoutChoice[] {
  const skill = skillForSection(section);
  if (!skill) return [];
  return [...skill.variants]
    .map((v) => ({ id: v.id, name: v.name, summary: v.summary, whenToUse: v.whenToUse, isDefault: v.id === skill.fallbackVariant }))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || (a.id < b.id ? -1 : 1));
}

/** True when `id` is one of the layouts registered for this section type. */
export function isLayoutOf(section: string, id: unknown): id is string {
  const found = getVariant(id);
  return !!found && !!skillForSection(section) && found.skill.id === skillForSection(section)!.id;
}

/** The layout a section is drawn with: `design.variant`, then the hero's older `data.layout`, then the default. Null when it has no layouts. */
export function currentLayoutId(block: Pick<Block, "type" | "design" | "data">): string | null {
  return resolveVariantId({ section: block.type, variantField: block.design?.variant, dataLayout: (block.data as { layout?: unknown } | undefined)?.layout });
}

/**
 * True when the section has a layout that the person chose (in the picker, in chat, or by naming it in words), so it must
 * not be changed unasked. A layout that Prism AI or a design plan chose carries `design.auto` and is not pinned: a later
 * plan may replace it. Layouts saved before this mark existed count as the person's, which is the safe reading.
 */
export function isPinned(block: Pick<Block, "type" | "design">): boolean {
  return isLayoutOf(block.type, block.design?.variant) && block.design?.auto !== true;
}
/**
 * The layout of a section that the person fixed, or undefined when a plan may choose. It is a layout they chose, or the
 * hero's older `data.layout` setting when it names something other than the default.
 */
export function pinnedLayoutId(block: Pick<Block, "type" | "design" | "data">): string | undefined {
  if (isPinned(block)) return block.design!.variant;
  if (!isLayoutOf(block.type, block.design?.variant)) {
    const current = currentLayoutId(block);
    if (current && current !== skillForSection(block.type)?.fallbackVariant) return current;
  }
  return undefined;
}
/** Same as isPinned. Kept under its Phase 3 name. */
export const hasChosenLayout = isPinned;
/**
 * The design of a section with its layout set to `id`, or with the layout cleared when `id` is null. Everything else in
 * the design is kept. A layout set by a person is pinned; pass `{ auto: true }` for one chosen by the app, which a later
 * plan may replace. Returns the design unchanged for an id that is not registered for the section, and undefined when
 * the result is the same as no design at all.
 */
export function withLayout(block: Pick<Block, "type" | "design">, id: string | null, options: { auto?: boolean } = {}): BlockDesign | undefined {
  if (id !== null && !isLayoutOf(block.type, id)) return block.design;
  const { variant: _old, auto: _auto, ...rest } = designOf(block);
  void _old; void _auto;
  const next: BlockDesign = id === null ? rest : { ...rest, variant: id, ...(options.auto ? { auto: true as const } : {}) };
  return sameDesign({ design: next }, { design: undefined }) ? undefined : next;
}
/**
 * Resets the options a layout does not offer, so a model or a rule cannot set something the layout does not support
 * (the contact banner draws its own background, for example). Alignment is a page-wide option and stays. The button
 * options stay when the section has a button, because that button exists in every layout.
 */
export function restrictToLayout(design: BlockDesign, layoutId: string | null): BlockDesign {
  const layout = layoutId ? getVariant(layoutId)?.variant : undefined;
  if (!layout) return design;
  const offered = new Set<string>(layout.allowedOverrides.map((k) => OVERRIDE_SPEC[k].design));
  const next: BlockDesign = { ...design };
  for (const spec of Object.values(OVERRIDE_SPEC)) {
    const field = spec.design as keyof BlockDesign;
    if (field === "align" || offered.has(field)) continue;
    if (design.cta && (field === "buttonStyle" || field === "buttonShape")) continue;
    (next as Record<string, unknown>)[field] = DEFAULT_DESIGN[field];
  }
  return next;
}
