import { describe, expect, it } from "vitest";
import { getBlockDefinition } from "@/blocks/definitions";
import { sameDesign } from "@/lib/design";
import { resolveSectionDesign } from "@/lib/skills/design-contract";
import { decisionForVariant, fallbackDecision, resolveVariantId } from "@/lib/skills/fallback";
import { loadMain, loadSkillParts, resolveOrder } from "@/lib/skills/loader";
import { buildInstructions, decide, planRoute, type RoutePlan } from "@/lib/skills/router";
import { getAnySkill, listAllSkillIds } from "@/lib/skills/registry";
import { getSkill, getVariant, listSkillIds, skillForSection } from "@/lib/skills/selector";

type ModelPlan = Extract<RoutePlan, { mode: "model" }>;
const modelPlan = (over: Partial<Parameters<typeof planRoute>[0]> = {}) => {
  const plan = planRoute({ operation: "select-variant", section: "hero", ...over });
  if (plan.mode !== "model") throw new Error(`expected a model plan, got ${plan.mode}`);
  return plan as ModelPlan;
};

describe("routing is deterministic and needs no model call", () => {
  it("plans a model call only when a choice is really open", () => {
    const plan = modelPlan();
    expect(plan.skillIds).toEqual(["section.hero"]);
    expect(plan.menu.map((v) => v.id)).toEqual(["hero.split", "hero.centered", "hero.statement"]);
    expect(plan.fallbackVariantId).toBe("hero.split");
  });

  it("is synchronous: choosing skills never waits on a model", () => {
    const plan = planRoute({ operation: "select-variant", section: "hero" });
    expect((plan as unknown as { then?: unknown }).then).toBeUndefined();
    expect(plan).not.toBeInstanceOf(Promise);
  });

  it("uses no model when the default is asked for, or the person pinned a variant", () => {
    expect(planRoute({ operation: "apply-default", section: "hero" })).toMatchObject({ mode: "deterministic", reason: "apply-default", variantId: "hero.split" });
    expect(planRoute({ operation: "select-variant", section: "hero", pinnedVariantId: "hero.centered" })).toMatchObject({ mode: "deterministic", reason: "pinned", variantId: "hero.centered" });
    expect(decide(planRoute({ operation: "select-variant", section: "hero", pinnedVariantId: "hero.centered" }))).toMatchObject({ source: "deterministic", variantId: "hero.centered", design: {} });
  });

  it("ignores a pinned value that is not a registered, available variant, and says so", () => {
    for (const pinned of ["hero.nope", "../x", "about.prose", 42, {}, "__proto__"]) {
      const plan = modelPlan({ pinnedVariantId: pinned });
      expect(plan.notes.join(" "), String(pinned)).toContain("was ignored");
    }
    expect(modelPlan({ pinnedVariantId: null }).notes).toEqual([]);
  });

  it("leaves a section without a skill to the existing behaviour", () => {
    for (const section of ["nope", "__proto__", "Hero", "constructor"]) {
      const plan = planRoute({ operation: "select-variant", section });
      expect(plan, section).toMatchObject({ mode: "legacy", reason: "no-skill" });
      expect(decide(plan), section).toMatchObject({ source: "legacy", variantId: null });
    }
  });

  it("turns a reply into a decision, and an unusable reply into the fallback", () => {
    const plan = modelPlan();
    expect(decide(plan, { section: "hero", variantId: "hero.centered" })).toMatchObject({ source: "model", variantId: "hero.centered" });
    expect(decide(plan, "I would pick something bold")).toMatchObject({ source: "fallback", variantId: "hero.split" });
    const noted = decide(modelPlan({ pinnedVariantId: "hero.nope" }), { section: "hero", variantId: "hero.split" });
    expect(noted.problems.join(" ")).toContain("was ignored");
  });
});

describe("loading is selective, deduplicated and refuses anything not registered", () => {
  it("loads only what was asked for, shared rules first, each once", () => {
    const one = loadSkillParts(["quality.content-integrity"]);
    expect(one).toMatchObject({ ok: true, ids: ["quality.content-integrity"] });
    const hero = loadSkillParts(["section.hero"]);
    expect(hero).toMatchObject({ ok: true, ids: ["quality.content-integrity", "section.hero"] });
    const many = loadSkillParts(["section.hero", "quality.content-integrity", "section.hero"]);
    expect(many.ok && many.ids).toEqual(["quality.content-integrity", "section.hero"]);
    expect(many.ok && many.parts.map((p) => p.text).join("\n").split("## quality.content-integrity").length - 1).toBe(1);
    expect(hero.ok && hero.parts.map((p) => p.role)).toEqual(["shared", "skill"]);
  });

  it("sends the model-facing sections, not the whole skill", () => {
    const hero = loadSkillParts(["section.hero"]);
    const text = hero.ok ? hero.parts.map((p) => p.text).join("\n") : "";
    expect(text).toContain("### Variant selection");
    expect(text).toContain("### Fallback behavior");
    for (const heading of ["Content rules", "When to use", "Expected output", "Failure conditions", "Visual hierarchy", "Responsive behavior", "Accessibility", "Design contract", "Inputs", "Purpose"]) expect(text, heading).not.toContain(`### ${heading}`);
    expect(text).toContain("### Rules");
  });

  it("refuses ids that are not registered, including anything that looks like a path, and echoes little of them", () => {
    for (const id of ["../../etc/passwd", "section.hero/../x", "section.hero\n", "__proto__", "constructor", "section.Hero", "", "section.", 42, null, undefined, {}, "x".repeat(300)]) {
      const r = loadSkillParts([id]);
      expect(r, String(id)).toMatchObject({ ok: false, reason: "unknown-skill" });
      expect(r.ok ? "" : r.problems.join(" ").length).toBeLessThan(90);
    }
    expect(loadSkillParts([])).toMatchObject({ ok: false, reason: "empty" });
    expect(resolveOrder(["section.hero", "../x"])).toMatchObject({ ok: false });
  });

  it("looks skills up only by registered id", () => {
    expect(listSkillIds()).toContain("section.hero");
    expect(listSkillIds()).toHaveLength(20);
    expect(listAllSkillIds()).toHaveLength(80);
    expect(getAnySkill("quality.content-integrity")?.category).toBe("quality");
    expect(getAnySkill("profession.photographer")?.category).toBe("profession");
    expect(getSkill("profession.photographer")).toBeUndefined();
    for (const bad of ["__proto__", "constructor", "toString", "profession.nope"]) expect(getAnySkill(bad), bad).toBeUndefined();
    expect(getSkill("section.hero")?.id).toBe("section.hero");
    for (const bad of ["__proto__", "toString", "section.hero ", "SECTION.HERO", 7, null]) expect(getSkill(bad), String(bad)).toBeUndefined();
    expect(getVariant("hero.split")?.skill.id).toBe("section.hero");
    expect(getVariant("__proto__")).toBeUndefined();
    expect(skillForSection("hero")?.id).toBe("section.hero");
    expect(skillForSection("nope")).toBeUndefined();
  });
});

describe("a request's instructions are bounded and never include the catalog", () => {
  it("builds main skill, shared rules, the hero skill and a menu of its variants, and reports the sizes", () => {
    const built = buildInstructions(modelPlan());
    if (!built.ok) throw new Error(built.problems.join("; "));
    expect(built.loadedSkillIds).toEqual(["quality.content-integrity", "section.hero"]);
    expect(built.text.startsWith(loadMain())).toBe(true);
    expect(built.text).toContain("hero.split");
    expect(built.text).toContain("hero.centered");
    expect(built.text).toContain("Fallback: hero.split");
    const b = built.breakdown;
    expect(b.totalChars).toBe(built.text.length);
    expect(b.mainChars + b.sharedChars + b.skillChars + b.menuChars).toBeLessThanOrEqual(b.totalChars);
    expect(built.estimatedTokens).toBe(Math.ceil(built.text.length / 4));
  });

  it("does not contain the catalog, other skills' metadata, paths, or parts of the skill the model does not need", () => {
    const built = buildInstructions(modelPlan());
    const text = built.ok ? built.text : "";
    for (const forbidden of ["schemaVersion", "catalog.json", "\"skills\":", "skills/sections", "metadata.json", "sourceHash", "## Accessibility", "Responsive behavior"]) expect(text, forbidden).not.toContain(forbidden);
  });

  it("stays inside the instruction budget, and falls back instead of sending too much", () => {
    const tight = buildInstructions(modelPlan({ budget: { maxInstructionChars: 300 } }));
    expect(tight).toMatchObject({ ok: false, reason: "over-budget", fallbackVariantId: "hero.split" });
    const menu = buildInstructions(modelPlan({ budget: { maxMenuVariants: 1 } }));
    expect(menu).toMatchObject({ ok: false, reason: "menu-too-large" });
    const roomy = buildInstructions(modelPlan({ budget: { maxInstructionChars: 40_000 } }));
    expect(roomy.ok).toBe(true);
  });
});

describe("existing portfolios keep their look", () => {
  it("resolves a saved hero in the order: new variant field, then data.layout, then the default", () => {
    expect(resolveVariantId({ section: "hero", variantField: "hero.centered", dataLayout: "split" })).toBe("hero.centered");
    expect(resolveVariantId({ section: "hero", variantField: "hero.nope", dataLayout: "center" })).toBe("hero.centered");
    expect(resolveVariantId({ section: "hero", variantField: undefined, dataLayout: "split" })).toBe("hero.split");
    expect(resolveVariantId({ section: "hero", dataLayout: "wide" })).toBe("hero.split");
    expect(resolveVariantId({ section: "hero" })).toBe("hero.split");
    expect(resolveVariantId({ section: "hero", variantField: 42, dataLayout: {} })).toBe("hero.split");
    expect(resolveVariantId({ section: "nope", dataLayout: "split" })).toBeNull();
  });

  it("matches what the app does today: the default variant is the hero's own default layout, and every variant is a layout the editor offers", () => {
    const def = getBlockDefinition("hero")!;
    const layout = def.defaults().layout as string;
    expect(resolveVariantId({ section: "hero", dataLayout: layout })).toBe(getSkill("section.hero")!.fallbackVariant);
    // A hero saved with data.layout resolves through each variant's legacyLayout, and those cover exactly what the editor offers.
    const legacy = getSkill("section.hero")!.variants.filter((v) => v.legacyLayout);
    for (const v of legacy) expect(def.schema.safeParse({ layout: v.legacyLayout }).success, v.id).toBe(true);
    const field = def.fields.find((f) => f.name === "layout");
    expect(field && field.kind === "select" ? field.options.map((o) => o.value).sort() : []).toEqual(legacy.map((v) => v.legacyLayout).sort());
  });

  it("gives the current look when the default variant is chosen, and no design change for any hero variant", () => {
    for (const v of getSkill("section.hero")!.variants) {
      const d = decisionForVariant("hero", v, "deterministic");
      expect(d.design, v.id).toEqual({});
      expect(resolveSectionDesign(v.defaults).plain, v.id).toBe(true);
      expect(sameDesign({ design: resolveSectionDesign(v.defaults).design }, {}), v.id).toBe(true);
    }
    expect(fallbackDecision({ section: "hero" })).toMatchObject({ source: "fallback", variantId: "hero.split" });
    expect(fallbackDecision({ section: "nope" })).toMatchObject({ source: "legacy", variantId: null });
  });
});
