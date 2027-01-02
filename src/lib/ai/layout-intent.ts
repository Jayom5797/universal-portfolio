import { layoutChoices } from "@/lib/skills/design-apply";

/**
 * Reads a layout request out of the words a person typed, with no model. "Use the timeline layout" names a layout of
 * the section; "put my projects in a card grid" does too. A request is recognised only when a layout name of that
 * section appears as whole words together with a word that asks for an arrangement, so ordinary wishes such as "make it
 * friendlier" or "more cards of praise" never change a layout by accident. Anything unclear returns null and the
 * caller treats the wishes as a look-and-feel request.
 */
export interface LayoutRequest {
  /** A layout of the section, or null for "go back to the default layout". */
  variantId: string | null;
  /** The request asked for nothing else, so no model is needed to carry it out. */
  layoutOnly: boolean;
}

const CUE = /\b(layout|layouts|arrangement|arrange|arranged|format|as an?|as the|into an?|into the|in an?|in the|switch to|change to|use an?|use the)\b/;
const RESET = /\b(default|original|standard|usual) layout\b|\breset (the |its |my )?layout\b|\blayout (back )?to (the )?default\b/;
/** Words that carry no wish of their own, so a request made only of these and a layout name is a layout request and nothing more. */
const FILLER = new Set(("a an the this that it its my our your please can could would you i we want like need to as in into use make set switch change show display " +
  "layout layouts arrangement arrange arranged format with and for of section them these those one instead now just lets let s me put turn give have be is should").split(" "));

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim();
const words = (text: string) => normalize(text).split(" ").filter(Boolean);
/** "card grid" also matches "card grids"; "cards" also matches "card". */
function forms(phrase: string): string[] {
  const p = normalize(phrase);
  return p.endsWith("s") ? [p, p.slice(0, -1)] : [p, `${p}s`];
}
const has = (text: string, phrase: string) => new RegExp(`(^| )${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`).test(text);

export function detectLayoutRequest(section: string, wishes: string | undefined): LayoutRequest | null {
  if (!wishes) return null;
  const text = normalize(wishes);
  if (!text) return null;
  const choices = layoutChoices(section);
  if (!choices.length) return null;
  const sectionWords = new Set([section.toLowerCase(), `${section.toLowerCase()}s`]);
  const only = (rest: string) => words(rest).every((w) => FILLER.has(w) || sectionWords.has(w));
  if (RESET.test(text)) return { variantId: null, layoutOnly: only(text.replace(RESET, " ")) };
  if (!CUE.test(text)) return null;
  // The longest layout name found wins, so "card grid" is not read as "grid" and "lead image" is not read as "lead".
  const found = choices.flatMap((c) => {
    const names = [...new Set([...forms(c.name), ...forms(c.id.split(".")[1].replace(/-/g, " "))])];
    const hit = names.filter((n) => has(text, n)).sort((a, b) => b.length - a.length)[0];
    return hit ? [{ id: c.id, hit }] : [];
  });
  if (!found.length) return null;
  const longest = Math.max(...found.map((f) => f.hit.length));
  const best = found.filter((f) => f.hit.length === longest);
  if (best.length !== 1) return null;
  let rest = text;
  for (const f of found) rest = rest.replace(new RegExp(`(^| )${f.hit}( |$)`), " ");
  return { variantId: best[0].id, layoutOnly: only(rest) };
}
