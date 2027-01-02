import { OVERRIDE_SPEC } from "./schemas.mjs";

/**
 * How the text of a request is put together from skills. Plain JavaScript and pure, so the router (server) and the
 * benchmark script (Node) build exactly the same text and the sizes the benchmark reports are the real ones.
 */

/**
 * The headings a model is given, by category. Everything else in a skill is for people and for the build's checks.
 * For a section skill the model gets how to choose between the variants and what to do when none fits. When to use, the
 * content it needs and the overrides it may add come from the variant menu, and the reply format from the main skill.
 */
export const MODEL_SECTIONS = {
  section: ["Variant selection", "Fallback behavior"],
  other: ["Rules"],
};

/** Foundation and motion skills are enforced by code and never sent to a model, so they have no model-facing sections. */
export const modelSectionsFor = (category) => (category === "section" ? MODEL_SECTIONS.section : category === "foundation" || category === "motion" ? [] : MODEL_SECTIONS.other);

/**
 * The text one skill contributes to a request: only its model-facing sections.
 * @param {string} id
 * @param {string} category
 * @param {ReadonlyArray<readonly [string, string]>} sections the skill's `## ` sections as [heading, text]
 * @returns {string | null} null when the skill has none of the model-facing sections
 */
export function partText(id, category, sections) {
  const wanted = modelSectionsFor(category).map((h) => h.toLowerCase());
  const picked = sections.filter(([heading]) => wanted.includes(heading.toLowerCase()));
  if (!picked.length) return null;
  return `## ${id}\n${picked.map(([heading, body]) => `### ${heading}\n${body}`).join("\n")}`;
}

/** "density (compact|balanced|spacious), background (plain|tint|accent|contrast)" */
export function overrideHelp(keys) {
  return keys.map((k) => `${k} (${Object.keys(OVERRIDE_SPEC[k]?.values ?? {}).join("|")})`).join(", ");
}
/**
 * The menu of one section's variants. It lists only that section's variants, never the catalog. Each line says when the
 * variant fits and what content it needs. The overrides each variant allows are named on its line and their values are
 * written once below, so the same values are not repeated for every variant.
 * @param {string} section
 * @param {ReadonlyArray<{ id: string, name: string, whenToUse: string, allowedOverrides: readonly string[], requires?: readonly string[] }>} menu
 * @param {string} fallbackId
 */
export function menuText(section, menu, fallbackId) {
  const keysOf = (v) => v.allowedOverrides.join(",");
  const needsOf = (v) => (v.requires ?? []).join(", ");
  const sameKeys = menu.length > 1 && menu.every((v) => keysOf(v) === keysOf(menu[0])) && menu[0].allowedOverrides.length > 0;
  const sameNeeds = menu.length > 1 && menu.every((v) => needsOf(v) === needsOf(menu[0])) && needsOf(menu[0]) !== "";
  const lines = menu.map((v) => {
    const needs = !sameNeeds && needsOf(v) ? ` Needs: ${needsOf(v)}.` : "";
    const keys = !sameKeys && v.allowedOverrides.length ? ` Overrides: ${v.allowedOverrides.join(", ")}.` : "";
    return `- ${v.id} (${v.name}): ${v.whenToUse}${needs}${keys}`;
  });
  const tail = [];
  if (sameNeeds) tail.push(`Every variant needs: ${needsOf(menu[0])}.`);
  const used = [...new Set(menu.flatMap((v) => v.allowedOverrides))];
  if (sameKeys) tail.push(`Overrides allowed for every variant above: ${overrideHelp(menu[0].allowedOverrides)}.`);
  else if (used.length) tail.push(`Override values: ${overrideHelp(used)}.`);
  return `## Menu for ${section}\n${lines.join("\n")}${tail.length ? `\n${tail.join("\n")}` : ""}\nFallback: ${fallbackId}`;
}
/** Main skill first, then the shared and section skills, then the menu. */
export function assemble(main, partTexts, menu) {
  return [main, ...partTexts, menu].join("\n\n");
}
