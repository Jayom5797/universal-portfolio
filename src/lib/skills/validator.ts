import { aiDecision, checkOverrides } from "./schemas.mjs";
import { decisionForVariant, fallbackDecision } from "./fallback";
import { compatibleVariants, getVariant, skillForSection, type SelectionFilter } from "./selector";
import type { AiDecision, LegacyDecision, ResolvedDecision } from "./types";

/**
 * Turns whatever a model replied into a decision the app may act on, or into a safe fallback. Nothing from the reply is
 * trusted: the section must match, the variant must be registered, belong to the section and suit the profession and
 * direction, and each override must be one the variant allows with a listed value. Nothing is evaluated, and nothing in
 * the reply can name a path, a style or a piece of code.
 */

/** A printable, short form of an untrusted value for use in a message. */
const show = (v: unknown) => String(typeof v === "string" ? v : typeof v).replace(/[^\x20-\x7e]/g, "?").slice(0, 40);

/** Reads a reply that is either an object or text holding a JSON object. Text around the object is ignored. */
export function parseDecision(raw: unknown): { ok: true; decision: AiDecision } | { ok: false; reason: string } {
  let value: unknown = raw;
  if (typeof raw === "string") {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) return { ok: false, reason: "the reply has no JSON object" };
    try { value = JSON.parse(raw.slice(start, end + 1)); } catch { return { ok: false, reason: "the reply is not valid JSON" }; }
  }
  const parsed = aiDecision.safeParse(value);
  return parsed.success ? { ok: true, decision: parsed.data } : { ok: false, reason: "the reply does not have a section and a variantId" };
}

export function validateDecision(raw: unknown, filter: SelectionFilter): ResolvedDecision | LegacyDecision {
  const skill = skillForSection(filter.section);
  if (!skill) return fallbackDecision(filter);

  const read = parseDecision(raw);
  if (!read.ok) return fallbackDecision(filter, [read.reason]);
  const { decision } = read;

  if (decision.section !== filter.section) return fallbackDecision(filter, [`the reply was for the "${show(decision.section)}" section, not "${filter.section}"`]);

  const found = getVariant(decision.variantId);
  const menu = compatibleVariants(filter);
  if (!found || found.skill.id !== skill.id || !menu.some((v) => v.id === found.variant.id)) {
    return fallbackDecision(filter, [`"${show(decision.variantId)}" is not a variant available for this section`]);
  }

  const { accepted, problems } = checkOverrides(found.variant.allowedOverrides, decision.overrides);
  return decisionForVariant(filter.section, found.variant, "model", accepted, problems);
}
