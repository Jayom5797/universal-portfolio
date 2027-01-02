import "server-only";
import { instructions, mainInstructions, otherSkills, SKILLS_SOURCE_HASH } from "./generated/registry.generated";
import { SKILL_ID } from "./schemas.mjs";
import { getSkill, listSkillIds } from "./selector";
import type { SkillCatalogEntry } from "./types";

/**
 * The server-only side of the registry: the instruction text of the main skill and of each registered skill. It is
 * compiled into generated/registry.generated.ts by the build, so a deployed server reads no files. Import it only from
 * server code (routes and server modules); a test checks that no client file does.
 */

export { SKILLS_SOURCE_HASH };

export function getMainInstructions(): string {
  return mainInstructions;
}

const others = new Map<string, SkillCatalogEntry>(otherSkills.map((s) => [s.id, s]));
/**
 * Any registered skill by id: a section skill (from the client catalog) or one of the other 60 (from the server registry).
 * The id is matched against the id pattern and then found in a Map, so a value from a user or a model cannot reach a prototype property.
 */
export function getAnySkill(id: unknown): SkillCatalogEntry | undefined {
  return getSkill(id) ?? (typeof id === "string" && SKILL_ID.test(id) ? others.get(id) : undefined);
}
/** The ids of every registered skill, sections first. */
export function listAllSkillIds(): string[] {
  return [...listSkillIds(), ...others.keys()];
}
/** The `## ` sections of a registered skill, in order, as [heading, text]. Undefined for any id that is not registered. */
export function getInstructionSections(id: unknown): readonly (readonly [string, string])[] | undefined {
  const skill = getAnySkill(id);
  return skill && Object.prototype.hasOwnProperty.call(instructions, skill.id) ? instructions[skill.id].sections : undefined;
}

export function registeredInstructionCount(): number {
  return Object.keys(instructions).length;
}
