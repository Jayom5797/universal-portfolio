import { SKILL_ID, VARIANT_ID } from "./schemas.mjs";
import { catalog } from "./generated/catalog.generated";
import type { CatalogVariant, SkillCatalogEntry } from "./types";

/**
 * Looks skills and variants up in the client-safe catalog. Every lookup is by a registered id: an id is matched against
 * the id pattern and then found in a Map, so a value from a user or a model can never become a path or a property name.
 * Nothing here touches the file system or sends anything to a model.
 */

const skills = new Map<string, SkillCatalogEntry>(catalog.map((s) => [s.id, s]));
const variants = new Map<string, { skill: SkillCatalogEntry; variant: CatalogVariant }>();
for (const skill of catalog) for (const variant of skill.variants) variants.set(variant.id, { skill, variant });

export function getSkill(id: unknown): SkillCatalogEntry | undefined {
  return typeof id === "string" && SKILL_ID.test(id) ? skills.get(id) : undefined;
}

export function getVariant(id: unknown): { skill: SkillCatalogEntry; variant: CatalogVariant } | undefined {
  return typeof id === "string" && VARIANT_ID.test(id) ? variants.get(id) : undefined;
}

/** The section skill for a section type such as "hero", or undefined when the section has none yet. */
export function skillForSection(section: unknown): SkillCatalogEntry | undefined {
  if (typeof section !== "string") return undefined;
  return catalog.find((s) => s.category === "section" && s.sections.includes(section));
}

export interface SelectionFilter {
  section: string;
  profession?: string;
  direction?: string;
}

/** A skill applies when it names the profession and direction, or "*". A profession or direction that is not given does not exclude anything. */
export function isCompatible(skill: SkillCatalogEntry, filter: Pick<SelectionFilter, "profession" | "direction">): boolean {
  const okProfession = !filter.profession || skill.professions.includes("*") || skill.professions.includes(filter.profession);
  const okDirection = !filter.direction || skill.directions.includes("*") || skill.directions.includes(filter.direction);
  return okProfession && okDirection;
}

/** The variants a model may choose from for one section, default first. Empty when the section has no compatible skill. */
export function compatibleVariants(filter: SelectionFilter): CatalogVariant[] {
  const skill = skillForSection(filter.section);
  if (!skill || !isCompatible(skill, filter)) return [];
  return [...skill.variants].sort((a, b) => Number(b.id === skill.fallbackVariant) - Number(a.id === skill.fallbackVariant) || (a.id < b.id ? -1 : 1));
}

export function listSkillIds(): string[] {
  return catalog.map((s) => s.id);
}
