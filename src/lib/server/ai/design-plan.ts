import "server-only";
import { parseLooseJson } from "@/lib/ai/regenerate";
import { HttpError } from "@/lib/server/errors";
import type { PortfolioDoc } from "@/lib/schema";
import { detectProfession, DIRECTIONS, MOTIONS } from "@/lib/skills/config";
import { interpretWishes, parseChoice, type DesignChoice } from "@/lib/skills/director";
import { getInstructionSections, getMainInstructions } from "@/lib/skills/registry";
import type { Generate } from "./regenerate";
/**
 * The one model call of a portfolio-wide design plan. It happens only when the person typed a wish the code could not
 * read (`interpretWishes` found nothing). The model picks a direction, a motion and a profession from fixed menus; it
 * never sees the content of the sections, and its reply is reduced to registered ids by `parseChoice`. The plan itself
 * is built by the director in code, so there is never a call per section.
 */
const PLAN_HEADING = "## Portfolio plan";
/** The plan part of the main skill, without the rest of it. */
export function planInstructions(): string {
  const main = getMainInstructions();
  const at = main.indexOf(PLAN_HEADING);
  return at < 0 ? "" : main.slice(at + PLAN_HEADING.length).trim();
}
/** The profession's own rules, only when a profession is known. */
function professionRules(doc: PortfolioDoc): string {
  const p = detectProfession(doc);
  if (!p) return "";
  const rules = getInstructionSections(`profession.${p.id}`)?.find(([h]) => h.toLowerCase() === "rules");
  return rules ? `Profession (${p.id}) rules:\n${rules[1]}` : "";
}
/** The text sent as the system message: the plan instructions, the profession's rules if known, and the two menus. */
export function designPlanInstructions(doc: PortfolioDoc): string {
  // A direction is named by its mood, the words before the first colon; the rest of its description is for people.
  const mood = (d: string) => d.split(":")[0];
  const menu = (title: string, list: readonly { id: string; description: string }[], short = false) => `${title}:\n${list.map((e) => `${e.id}: ${short ? mood(e.description) : e.description}`).join("\n")}`;
  return [planInstructions(), professionRules(doc), menu("Directions", DIRECTIONS, true), menu("Motions", MOTIONS)].filter(Boolean).join("\n\n");
}
/** The user message: the wish and a few facts about the page. It holds no section content. */
export function designPlanPrompt(doc: PortfolioDoc, wishes: string): string {
  const types = [...new Set(doc.blocks.filter((b) => b.visible).map((b) => b.type))].join(", ");
  return `Wish: ${JSON.stringify(wishes.slice(0, 400))}\nSections: ${types || "none"}\nHeadline: ${JSON.stringify(doc.profile.headline.slice(0, 120))}`;
}
export interface DesignPlanAnswer {
  choice: DesignChoice;
  /** "rules": read by code. "model": one call. "none": nothing to read or the call was not usable. */
  source: "rules" | "model" | "none";
  calls: number;
}
/** Reads the wish with code, and asks the model once only when code could not. An unusable reply is the same as no choice. */
export async function chooseDesign(doc: PortfolioDoc, wishes: string, generate: Generate | null): Promise<DesignPlanAnswer> {
  const read = interpretWishes(doc, wishes);
  if (read.understood) return { choice: read.choice, source: "rules", calls: 0 };
  if (!read.needsAi || !generate) return { choice: {}, source: "none", calls: 0 };
  try {
    const reply = await generate(designPlanInstructions(doc), designPlanPrompt(doc, wishes), { temperature: 0.2 });
    const choice = parseChoice(parseLooseJson(reply));
    return { choice, source: Object.keys(choice).length ? "model" : "none", calls: 1 };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return { choice: {}, source: "none", calls: 1 };
  }
}
