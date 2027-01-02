import "server-only";
import { assemble, menuText } from "./assemble.mjs";
import { decisionForVariant, fallbackDecision, legacyDecision } from "./fallback";
import { loadMain, loadSkillParts } from "./loader";
import { compatibleVariants, getVariant, skillForSection } from "./selector";
import { estimateTokens, resolveBudget, type SkillBudget } from "./token-budget";
import { validateDecision } from "./validator";
import type { CatalogVariant, LegacyDecision, Operation, ResolvedDecision } from "./types";

/**
 * Decides which skills an operation needs and builds the bounded instructions for the model. Routing is deterministic:
 * the operation and the section type are already known, so no model call is ever made to choose a skill. When the answer
 * is already certain (the person pinned a variant, there is only one, or the operation asks for the default) no model
 * call is needed at all. The complete catalog is never placed in a request: a request carries the main skill, the
 * skills for one section, the shared rules they depend on, and a menu of that section's variants.
 */

export interface RouteRequest {
  operation: Operation;
  section: string;
  profession?: string;
  direction?: string;
  /** A variant the person chose by hand. Used only if it is registered and available for this section. */
  pinnedVariantId?: unknown;
  budget?: Partial<SkillBudget>;
}

interface PlanBase { operation: Operation; section: string; profession?: string; direction?: string; notes: string[] }

export type RoutePlan =
  | (PlanBase & { mode: "legacy"; reason: "no-skill" | "no-compatible-variant" })
  | (PlanBase & { mode: "deterministic"; reason: "pinned" | "single-variant" | "apply-default"; variantId: string })
  | (PlanBase & { mode: "model"; skillIds: string[]; menu: CatalogVariant[]; fallbackVariantId: string; budget: SkillBudget });

export function planRoute(req: RouteRequest): RoutePlan {
  const base: PlanBase = { operation: req.operation, section: req.section, profession: req.profession, direction: req.direction, notes: [] };
  const skill = skillForSection(req.section);
  if (!skill) return { ...base, mode: "legacy", reason: "no-skill" };
  const menu = compatibleVariants({ section: req.section, profession: req.profession, direction: req.direction });
  if (!menu.length) return { ...base, mode: "legacy", reason: "no-compatible-variant" };
  const fallbackVariantId = menu.find((v) => v.id === skill.fallbackVariant)?.id ?? menu[0].id;

  if (req.operation === "apply-default") return { ...base, mode: "deterministic", reason: "apply-default", variantId: fallbackVariantId };

  if (req.pinnedVariantId !== undefined && req.pinnedVariantId !== null) {
    const found = getVariant(req.pinnedVariantId);
    if (found && menu.some((v) => v.id === found.variant.id)) return { ...base, mode: "deterministic", reason: "pinned", variantId: found.variant.id };
    base.notes.push("the pinned variant is not available for this section and was ignored");
  }
  if (menu.length === 1) return { ...base, mode: "deterministic", reason: "single-variant", variantId: menu[0].id };

  return { ...base, mode: "model", skillIds: [skill.id], menu, fallbackVariantId, budget: resolveBudget(req.budget) };
}

export interface InstructionBreakdown {
  mainChars: number;
  sharedChars: number;
  skillChars: number;
  menuChars: number;
  totalChars: number;
}

export type BuiltInstructions =
  | { ok: true; text: string; loadedSkillIds: string[]; breakdown: InstructionBreakdown; estimatedTokens: number }
  | { ok: false; reason: "menu-too-large" | "over-budget" | "load-failed"; problems: string[]; fallbackVariantId: string };

/**
 * The instructions for the one model call a "model" plan needs: main skill, the section's model-facing sections, shared
 * rules, and the menu. The size is checked against the budget; over it, nothing is sent and the caller uses the
 * fallback. `estimatedTokens` is an estimate (characters / 4), not provider usage.
 */
export function buildInstructions(plan: Extract<RoutePlan, { mode: "model" }>): BuiltInstructions {
  const fail = (reason: "menu-too-large" | "over-budget" | "load-failed", problems: string[]): BuiltInstructions => ({ ok: false, reason, problems, fallbackVariantId: plan.fallbackVariantId });
  if (plan.menu.length > plan.budget.maxMenuVariants) return fail("menu-too-large", [`the menu has ${plan.menu.length} variants; the limit is ${plan.budget.maxMenuVariants}`]);
  const loaded = loadSkillParts(plan.skillIds);
  if (!loaded.ok) return fail("load-failed", loaded.problems);

  const main = loadMain();
  const menu = menuText(plan.section, plan.menu, plan.fallbackVariantId);
  const text = assemble(main, loaded.parts.map((p) => p.text), menu);
  if (text.length > plan.budget.maxInstructionChars) return fail("over-budget", [`the instructions are ${text.length} characters; the limit is ${plan.budget.maxInstructionChars}`]);

  const sum = (role: "skill" | "shared") => loaded.parts.filter((p) => p.role === role).reduce((n, p) => n + p.chars, 0);
  return {
    ok: true, text, loadedSkillIds: loaded.ids,
    breakdown: { mainChars: main.length, sharedChars: sum("shared"), skillChars: sum("skill"), menuChars: menu.length, totalChars: text.length },
    estimatedTokens: estimateTokens(text.length),
  };
}

/**
 * The final decision for a plan. A "model" plan needs the model's reply (`reply`); it is validated and, if it is not
 * usable, replaced by the fallback. The other plans need no reply.
 */
export function decide(plan: RoutePlan, reply?: unknown): ResolvedDecision | LegacyDecision {
  if (plan.mode === "legacy") return legacyDecision(plan.section, [`no skill applies (${plan.reason}), so the current look is kept`]);
  if (plan.mode === "deterministic") {
    const found = getVariant(plan.variantId);
    return found ? decisionForVariant(plan.section, found.variant, "deterministic", {}, plan.notes) : fallbackDecision({ section: plan.section, profession: plan.profession, direction: plan.direction }, plan.notes);
  }
  const result = validateDecision(reply, { section: plan.section, profession: plan.profession, direction: plan.direction });
  return { ...result, problems: [...plan.notes, ...result.problems] };
}
