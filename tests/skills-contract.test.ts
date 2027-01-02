import { describe, expect, it } from "vitest";
import { MAX_STRONG_BANDS } from "@/lib/ai/design-plan";
import { accentIds, blockDesign, themeIds, type ThemeSettings } from "@/lib/schema";
import { themeStyle } from "@/lib/themes";
import { PAGE_WIDE, SECTION_OVERRIDABLE, canSectionOverride, contractFor, resolveSectionDesign } from "@/lib/skills/design-contract";
import { OVERRIDE_KEYS } from "@/lib/skills/schemas.mjs";
import {
  budgetFromEnv, createMemorySink, DEFAULT_BUDGET, estimateTokens, estimatedUsage, fromProviderUsage, resolveBudget, sanitizeRecord, summarize,
} from "@/lib/skills/token-budget";

const combos: ThemeSettings[] = themeIds.flatMap((id) => (["light", "dark"] as const).flatMap((mode) => accentIds.map((accent) => ({ id, mode, accent }))));

describe("the global design contract", () => {
  it("is built from the existing theme tokens for every theme, mode and accent, and is the same every time", () => {
    expect(combos).toHaveLength(48);
    for (const s of combos) {
      const c = contractFor(s);
      const t = themeStyle(s) as Record<string, string>;
      expect(c, JSON.stringify(s)).toEqual(contractFor({ ...s }));
      expect(c.theme).toEqual(s);
      expect(c.direction).toBe(s.id);
      expect(c.color).toMatchObject({ accent: t["--pf-accent"], accentPartner: t["--pf-accent-2"], onAccent: t["--pf-accent-fg"], background: t["--pf-bg"], foreground: t["--pf-fg"] });
      expect(c.typography).toMatchObject({ headingFont: t["--pf-font-heading"], h1Size: t["--pf-h1-size"], h2Size: t["--pf-h2-size"] });
      expect(c.layout.width).toBe(t["--pf-width"]);
      expect(c.shape.radius).toBe(t["--pf-radius"]);
      expect(c.spacing.section).toBe(t["--pf-space"]);
      for (const group of [c.color, c.typography]) for (const v of Object.values(group)) expect(typeof v === "string" && v.length > 0, JSON.stringify(s)).toBe(true);
    }
  });

  it("describes each existing theme's density, and starts buttons and motion from the existing defaults", () => {
    const dens = (id: ThemeSettings["id"]) => contractFor({ id, mode: "light", accent: "blue" }).density;
    expect([dens("minimal"), dens("editorial"), dens("technical"), dens("showcase")]).toEqual(["balanced", "balanced", "compact", "spacious"]);
    const c = contractFor({ id: "minimal", mode: "light", accent: "blue" });
    expect(c.button).toEqual({ style: "solid", shape: "rounded" });
    expect(c.motion).toEqual({ intensity: "subtle", respectsReducedMotion: true });
    expect(c.rhythm).toEqual({ maxStrongBands: MAX_STRONG_BANDS, noAdjacentStrongBands: true, noAdjacentTints: true });
  });

  it("lets a section change only the override vocabulary, and nothing page-wide", () => {
    expect([...SECTION_OVERRIDABLE]).toEqual([...OVERRIDE_KEYS]);
    for (const key of OVERRIDE_KEYS) expect(canSectionOverride(key)).toBe(true);
    for (const key of ["fontFamily", "headingFont", "accent", "color", "radius", "width", "cardBorder", "motion", "theme", "direction", "__proto__", "cta"]) expect(canSectionOverride(key), key).toBe(false);
    expect([...PAGE_WIDE]).toEqual(expect.arrayContaining(["color", "typography", "shape", "layout", "motion", "direction"]));
  });

  it("turns a variant and its overrides into valid section design options, without storing anything", () => {
    const { design, plain } = resolveSectionDesign({ density: "spacious" }, { background: "tint", buttonShape: "pill" });
    expect(blockDesign.safeParse(design).success).toBe(true);
    expect(design).toMatchObject({ spacing: "roomy", background: "tint", buttonShape: "pill", align: "left", cta: null });
    expect(plain).toBe(false);
    expect(resolveSectionDesign({}).plain).toBe(true);
    expect(resolveSectionDesign({ density: "huge" } as never, { background: "neon" } as never).plain).toBe(true);
  });
});

describe("token measurement", () => {
  it("estimates as characters / 4 and labels it an estimate", () => {
    expect([0, 1, 4, 5, 1000].map(estimateTokens)).toEqual([0, 1, 1, 2, 250]);
    expect(estimatedUsage(400, 40)).toEqual({ source: "estimated", input: 100, output: 10, total: 110, cached: null });
  });

  it("keeps budgets in range and reads them from the environment only when they are whole numbers", () => {
    expect(resolveBudget()).toEqual(DEFAULT_BUDGET);
    expect(resolveBudget({ maxInstructionChars: 1 }).maxInstructionChars).toBe(200);
    expect(resolveBudget({ maxInstructionChars: 10 ** 9 }).maxInstructionChars).toBe(40_000);
    expect(resolveBudget({ maxMenuVariants: 0 }).maxMenuVariants).toBe(1);
    expect(resolveBudget({ maxInstructionChars: Number.NaN, maxMenuVariants: "5" as never })).toEqual(DEFAULT_BUDGET);
    expect(budgetFromEnv({ SKILLS_MAX_INSTRUCTION_CHARS: "4000", SKILLS_MAX_MENU_VARIANTS: "6" })).toEqual({ maxInstructionChars: 4000, maxMenuVariants: 6 });
    expect(budgetFromEnv({ SKILLS_MAX_INSTRUCTION_CHARS: "lots", SKILLS_MAX_MENU_VARIANTS: "-3" })).toEqual({});
  });

  it("normalises what a provider reports, and leaves a missing number missing", () => {
    expect(fromProviderUsage({ inputTokens: 120, outputTokens: 30, totalTokens: 150, cachedInputTokens: 100 })).toEqual({ source: "provider", input: 120, output: 30, total: 150, cached: 100 });
    expect(fromProviderUsage({ promptTokens: 10, completionTokens: 5 })).toEqual({ source: "provider", input: 10, output: 5, total: 15, cached: null });
    expect(fromProviderUsage({ inputTokens: 10, inputTokenDetails: { cacheReadTokens: 7 } })).toMatchObject({ input: 10, output: null, total: null, cached: 7 });
    for (const bad of [undefined, null, "x", 5, [], { inputTokens: -1, outputTokens: Number.NaN, totalTokens: "9" }]) expect(fromProviderUsage(bad), String(bad)).toEqual({ source: "provider", input: null, output: null, total: null, cached: null });
  });

  it("records no prompt, reply or portfolio text, whatever it is given", () => {
    const record = sanitizeRecord({
      operation: "select-variant", calls: 1, latencyMs: 812, loadedSkillIds: ["section.hero", "../etc/passwd", "quality.content-integrity"],
      tokens: { source: "provider", input: 900, output: 40, total: 940, cached: 0, prompt: "SECRET portfolio text" },
      prompt: "SECRET portfolio text", reply: "{\"variantId\":\"x\"}", profile: { name: "Aarav Mehta" },
    });
    expect(record).not.toBeNull();
    expect(Object.keys(record!).sort()).toEqual(["calls", "latencyMs", "loadedSkillIds", "operation", "tokens"]);
    expect(Object.keys(record!.tokens).sort()).toEqual(["cached", "input", "output", "source", "total"]);
    expect(record!.loadedSkillIds).toEqual(["section.hero", "quality.content-integrity"]);
    expect(JSON.stringify(record)).not.toMatch(/SECRET|Aarav|variantId|passwd/);
    for (const bad of [null, "x", {}, { operation: "Select Variant!", calls: 1 }, { operation: "ok", calls: -1 }, { operation: "a".repeat(60), calls: 1 }]) expect(sanitizeRecord(bad), JSON.stringify(bad)).toBeNull();
  });

  it("keeps estimated and provider-reported totals apart", () => {
    const sink = createMemorySink(3);
    const rec = (source: "provider" | "estimated", n: number) => ({ operation: "select-variant", calls: 1, latencyMs: 100, loadedSkillIds: ["section.hero"], tokens: { source, input: n, output: 1, total: n + 1, cached: null } });
    sink.record(rec("provider", 100));
    sink.record(rec("estimated", 800));
    sink.record(rec("provider", 300));
    sink.record(rec("provider", 500));
    expect(sink.records()).toHaveLength(3);
    const s = summarize(sink.records());
    expect(s.bySource.provider).toMatchObject({ records: 2, input: 800 });
    expect(s.bySource.estimated).toMatchObject({ records: 1, input: 800 });
    expect(s).toMatchObject({ operations: 3, calls: 3, avgLatencyMs: 100 });
    expect(summarize([])).toMatchObject({ operations: 0, avgLatencyMs: null });
  });
});
