import { describe, expect, it } from "vitest";
import { applyPatches } from "@/lib/ai/regenerate";
import { detectLayoutRequest } from "@/lib/ai/layout-intent";
import { applyDocOp, contextFor } from "@/lib/ai/ops";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { BlockDesign, PortfolioDoc } from "@/lib/schema";
import { contentProfile, designSection, regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { createMeter, recentUsage, recordUsage } from "@/lib/server/ai/usage";
import { currentLayoutId, hasChosenLayout, isLayoutOf, layoutChoices, restrictToLayout, withLayout } from "@/lib/skills/design-apply";
import { catalog } from "@/lib/skills/generated/catalog.generated";
import { estimatedUsage, sanitizeRecord } from "@/lib/skills/token-budget";

const D = (o: Partial<BlockDesign> = {}): BlockDesign => ({ background: "plain", align: "left", spacing: "regular", buttonStyle: "solid", buttonShape: "rounded", cardSize: "medium", cta: null, ...o });

function makeDoc(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", email: "aarav@example.com", links: [{ label: "GitHub", url: "https://github.com/aarav" }] },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About", { body: "I build small web apps.\n\nI like databases." }),
      createBlock("experience", "Experience", { items: [{ role: "Intern", org: "Example Labs", start: "2025", end: "", summary: "Built a dashboard." }, { role: "Assistant", org: "", start: "2024", end: "2025", summary: "" }] }),
      createBlock("projects", "Projects", { items: [{ title: "Lab app", summary: "A booking app.", role: "", methods: [], outcome: "", image: null, url: "https://lab.example.com", repoUrl: "" }] }),
      createBlock("contact", "Contact", { message: "Write to me.", showEmail: true }),
    ],
  };
}
const find = (doc: PortfolioDoc, type: string) => doc.blocks.find((b) => b.type === type)!;
const withDesign = (doc: PortfolioDoc, type: string, design: BlockDesign): PortfolioDoc => ({ ...doc, blocks: doc.blocks.map((b) => (b.type === type ? { ...b, design } : b)) });
function scripted(...answers: (string | Error)[]) {
  const sent: { instructions: string; prompt: string }[] = [];
  let i = 0;
  const generate: Generate = async (instructions, prompt) => {
    sent.push({ instructions, prompt });
    const a = answers[Math.min(i++, answers.length - 1)];
    if (a instanceof Error) throw a;
    return a;
  };
  return { generate, sent, calls: () => i };
}
const answer = (o: Record<string, unknown>) => JSON.stringify({ background: "plain", align: "left", spacing: "regular", buttonStyle: "solid", buttonShape: "rounded", cardSize: "medium", cta: null, reason: "Fits.", ...o });
const run = (doc: PortfolioDoc, type: string, generate: Generate, wishes = "", extra: Record<string, unknown> = {}) =>
  regenerateSection(doc, find(doc, type), generate, { text: false, design: true, wishes, ...extra });

describe("the catalog still offers every layout", () => {
  it("has three layouts, the default first, for each of the 20 section types", () => {
    const sections = catalog.filter((s) => s.category === "section");
    expect(sections).toHaveLength(20);
    let total = 0;
    for (const s of sections) {
      const choices = layoutChoices(s.sections[0]);
      expect(choices, s.id).toHaveLength(3);
      expect(choices[0].isDefault, s.id).toBe(true);
      expect(choices.filter((c) => c.isDefault)).toHaveLength(1);
      for (const c of choices) { expect(c.name.length).toBeGreaterThan(1); expect(c.summary.length).toBeGreaterThan(10); }
      total += choices.length;
    }
    expect(total).toBe(60);
  });
});

describe("layout helpers", () => {
  it("accepts only a layout registered for the section, and stores it in design.variant", () => {
    const b = find(makeDoc(), "projects");
    expect(isLayoutOf("projects", "projects.featured")).toBe(true);
    for (const bad of ["experience.rows", "projects.nope", "__proto__", "", 5, null, undefined, { a: 1 }]) expect(isLayoutOf("projects", bad), String(bad)).toBe(false);
    expect(withLayout(b, "projects.featured")?.variant).toBe("projects.featured");
    expect(withLayout(b, "experience.rows")).toBe(b.design);
    expect(withLayout({ ...b, design: D({ variant: "projects.featured", background: "tint" }) }, null)).toMatchObject({ background: "tint" });
    expect(withLayout({ ...b, design: D({ variant: "projects.featured" }) }, null)).toBeUndefined();
  });

  it("finds the layout a section really has: design.variant, then the hero's data.layout, then the default", () => {
    const hero = find(makeDoc(), "hero");
    expect(currentLayoutId(hero)).toBe("hero.split");
    expect(currentLayoutId({ ...hero, data: { ...hero.data, layout: "center" } })).toBe("hero.centered");
    expect(currentLayoutId({ ...hero, data: { ...hero.data, layout: "center" }, design: D({ variant: "hero.statement" }) })).toBe("hero.statement");
    expect(hasChosenLayout(hero)).toBe(false);
    expect(hasChosenLayout({ ...hero, design: D({ variant: "hero.nope" }) })).toBe(false);
  });

  it("resets what a layout does not offer, except alignment and the buttons of a section button", () => {
    const loud = D({ background: "accent", spacing: "roomy", buttonShape: "pill", buttonStyle: "outline", cardSize: "large", align: "center" });
    expect(restrictToLayout(loud, "contact.banner")).toMatchObject({ background: "plain", spacing: "roomy", buttonShape: "pill", buttonStyle: "solid", cardSize: "medium", align: "center" });
    const withButton = { ...loud, cta: { label: "Get in touch", target: "email" } };
    expect(restrictToLayout(withButton, "about.prose")).toMatchObject({ buttonShape: "pill", buttonStyle: "outline", cardSize: "medium" });
    expect(restrictToLayout(loud, "nope.nope")).toBe(loud);
  });
});

describe("a layout asked for in words is read without a model", () => {
  const cases: [string, string, string | null][] = [
    ["projects", "use the featured layout", "projects.featured"],
    ["projects", "Show my projects as a card grid", "projects.card-grid"],
    ["experience", "switch to the rows layout", "experience.rows"],
    ["equipment", "put the machines in a table", "equipment.table"],
    ["gallery", "arrange the photos as a masonry", "gallery.masonry"],
    ["gallery", "use the lead image layout", "gallery.lead"],
    ["repos", "group them as by language layout", "repos.by-language"],
    ["education", "change to the timeline layout", "education.timeline"],
    ["contact", "use a banner", "contact.banner"],
  ];
  for (const [section, text, id] of cases) it(`${section}: "${text}"`, () => expect(detectLayoutRequest(section, text)?.variantId).toBe(id));

  it("says when nothing else was asked for", () => {
    expect(detectLayoutRequest("projects", "use the featured layout")?.layoutOnly).toBe(true);
    expect(detectLayoutRequest("projects", "please use the featured layout for the projects section")?.layoutOnly).toBe(true);
    expect(detectLayoutRequest("projects", "use the featured layout and make it warmer and friendlier")?.layoutOnly).toBe(false);
  });

  it("reads a request to go back to the default layout", () => {
    expect(detectLayoutRequest("projects", "reset the layout")).toEqual({ variantId: null, layoutOnly: true });
    expect(detectLayoutRequest("experience", "use the default layout")).toEqual({ variantId: null, layoutOnly: true });
  });

  it("ignores ordinary wishes, a layout of another section and anything ambiguous", () => {
    for (const text of ["make it friendlier", "more cards of praise for my work", "a calmer look", "featured", "I like the table at my desk", "use the timeline layout", "", "   "]) {
      expect(detectLayoutRequest("projects", text), text).toBeNull();
    }
    expect(detectLayoutRequest("nope", "use the featured layout")).toBeNull();
    expect(detectLayoutRequest("projects", undefined)).toBeNull();
  });
});

describe("regenerating a design chooses the layout with as few calls as possible", () => {
  it("changes a layout named in words with no model call and keeps every other option", async () => {
    const doc = withDesign(makeDoc(), "experience", D({ background: "tint", spacing: "roomy" }));
    const s = scripted(answer({}));
    const r = await run(doc, "experience", s.generate, "use the rows layout");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(s.calls()).toBe(0);
    expect(r.metrics).toMatchObject({ calls: 0, contextChars: 0, fallback: false, intent: "layout-only", loadedSkillIds: ["section.experience"] });
    expect(r.patches).toHaveLength(1);
    expect(r.patches[0].keys).toEqual(["design"]);
    expect(r.patches[0].after).toMatchObject({ variant: "experience.rows", background: "tint", spacing: "roomy" });
    expect(r.summary).toMatch(/Dated rows layout/);
    // The person's words are never touched.
    const applied = applyPatches(doc, r.patches).doc;
    expect(find(applied, "experience").data).toEqual(find(doc, "experience").data);
    expect(find(applied, "experience").design?.variant).toBe("experience.rows");
  });

  it("says so, with no call, when the section already has that layout, and resets to the default on request", async () => {
    const doc = withDesign(makeDoc(), "experience", D({ variant: "experience.rows" }));
    const s = scripted(answer({}));
    const same = await run(doc, "experience", s.generate, "use the rows layout");
    expect(same.ok && same.patches).toHaveLength(0);
    expect(same.ok && same.message).toMatch(/already uses that layout/);
    const reset = await run(doc, "experience", s.generate, "reset the layout");
    expect(reset.ok && reset.patches[0].after).not.toHaveProperty("variant");
    expect(s.calls()).toBe(0);
  });

  it("makes one call for a layout and a look together, with the layout fixed and no menu sent", async () => {
    const doc = makeDoc();
    const s = scripted(answer({ background: "tint", variantId: "projects.alternating" }));
    const r = await run(doc, "projects", s.generate, "use the featured layout and make it warmer");
    expect(s.calls()).toBe(1);
    expect(s.sent[0].instructions).not.toContain("Menu for");
    expect(s.sent[0].instructions).not.toContain("variantId");
    expect(r.ok && r.patches[0].after).toMatchObject({ variant: "projects.featured", background: "tint" });
    expect(r.ok && r.metrics?.intent).toBe("layout-fixed");
  });

  it("leaves the arrangement alone, and sends no menu, when no wishes were given", async () => {
    const s = scripted(answer({ spacing: "roomy", variantId: "experience.rows" }));
    const r = await run(makeDoc(), "experience", s.generate);
    expect(s.calls()).toBe(1);
    expect(s.sent[0].instructions).not.toContain("Menu for");
    expect(r.ok && (r.patches[0].after as BlockDesign).variant).toBeUndefined();
    expect(r.ok && r.metrics).toMatchObject({ intent: "style", loadedSkillIds: [] });
  });

  it("asks the model to choose the layout, in the same single call, when wishes were given and nothing is pinned", async () => {
    const doc = makeDoc();
    const s = scripted(answer({ spacing: "roomy", variantId: "experience.rows" }));
    const r = await run(doc, "experience", s.generate, "make it easier to scan");
    expect(s.calls()).toBe(1);
    const sent = s.sent[0];
    // Only this section's instructions and menu, with no other skill and no shared content rules.
    expect(sent.instructions).toContain("## Menu for experience");
    for (const id of ["experience.timeline", "experience.rows", "experience.cards"]) expect(sent.instructions).toContain(id);
    expect(sent.instructions).toContain("### Variant selection");
    expect(sent.instructions).not.toMatch(/section\.(hero|about|projects|contact)|quality\.content-integrity|design-director/);
    expect(sent.instructions).toContain('"variantId"');
    expect(r.ok && r.patches[0].after).toMatchObject({ variant: "experience.rows", spacing: "roomy" });
    expect(r.ok && r.metrics).toMatchObject({ calls: 1, intent: "layout-open", fallback: false, loadedSkillIds: ["section.experience"] });
    expect(r.ok && r.metrics?.contextChars).toBe(sent.instructions.length + sent.prompt.length);
  });

  it("keeps the layout when the model's layout is not valid, and stores nothing for the default layout", async () => {
    const doc = makeDoc();
    for (const variantId of ["projects.nope", "experience.rows", "../../etc/passwd", "__proto__", 42, null, undefined, "PROJECTS.FEATURED"]) {
      const r = await run(doc, "projects", scripted(answer({ background: "tint", variantId })).generate, "make it stand out");
      expect(r.ok, String(variantId)).toBe(true);
      expect(r.ok && (r.patches[0].after as BlockDesign).variant, String(variantId)).toBeUndefined();
    }
    const def = await run(doc, "experience", scripted(answer({ background: "tint", variantId: "experience.timeline" })).generate, "make it stand out");
    expect(def.ok && (def.patches[0].after as BlockDesign).variant).toBeUndefined();
  });

  it("does not offer a layout to choose from when the person already chose one, and keeps it", async () => {
    const doc = withDesign(makeDoc(), "projects", D({ variant: "projects.featured" }));
    const s = scripted(answer({ background: "tint", variantId: "projects.alternating" }));
    const r = await run(doc, "projects", s.generate);
    expect(s.sent[0].instructions).not.toContain("Menu for");
    expect(r.ok && r.patches[0].after).toMatchObject({ variant: "projects.featured", background: "tint" });
    expect(r.ok && r.metrics?.intent).toBe("style");
    // Asking for a different layout in words does change it.
    const changed = await run(doc, "projects", scripted(answer({})).generate, "use the alternating layout");
    expect(changed.ok && changed.patches[0].after).toMatchObject({ variant: "projects.alternating" });
  });

  it("resets options a chosen layout does not offer", async () => {
    const r = await run(makeDoc(), "contact", scripted(answer({ background: "accent", spacing: "roomy", variantId: "contact.banner" })).generate, "a bolder ending");
    expect(r.ok && r.patches[0].after).toMatchObject({ variant: "contact.banner", background: "plain", spacing: "roomy" });
  });

  it("uses the app's own rules after one call when the model fails or answers nonsense, and records the fallback", async () => {
    for (const s of [scripted(new Error("down")), scripted("nonsense"), scripted(JSON.stringify({ hello: 1 }))]) {
      const r = await run(makeDoc(), "contact", s.generate);
      expect(r.ok).toBe(true);
      expect(s.calls()).toBe(1);
      expect(r.ok && r.metrics).toMatchObject({ calls: 1, fallback: true });
      expect(r.ok && r.summary).toMatch(/standard design/);
    }
  });

  it("still carries a layout named in words when the model cannot be used", async () => {
    const r = await run(makeDoc(), "projects", scripted(new Error("down")).generate, "use the featured layout and make it warmer");
    expect(r.ok && r.patches[0].after).toMatchObject({ variant: "projects.featured" });
    expect(r.ok && r.metrics?.fallback).toBe(true);
  });

  it("uses the behaviour from before layouts when skills are off, including the old prompt", async () => {
    const doc = makeDoc();
    const s = scripted(answer({ variantId: "experience.rows", background: "tint" }));
    const r = await run(doc, "experience", s.generate, "use the rows layout", { skills: false });
    expect(r.ok && (r.patches[0].after as BlockDesign).variant).toBeUndefined();
    expect(s.sent[0].instructions).not.toContain("Menu for");
    expect(s.sent[0].prompt).toContain("Content: ");
    expect(s.sent[0].prompt).toContain("Example Labs");
    expect(r.ok && r.metrics).toMatchObject({ calls: 1, loadedSkillIds: [] });
  });

  it("sends counts, not the person's words, about the section", async () => {
    const doc = makeDoc();
    const s = scripted(answer({}));
    await run(doc, "experience", s.generate);
    expect(s.sent[0].prompt).toContain("items: 2");
    expect(s.sent[0].prompt).not.toContain("Example Labs");
    expect(s.sent[0].prompt).not.toContain("dashboard");
    expect(contentProfile(find(doc, "about"))).toBe("body: 42 characters, 2 paragraphs");
  });

  it("can be called through designSection directly and never throws on a cancelled request without a model", async () => {
    const doc = makeDoc();
    const res = await designSection(doc, find(doc, "projects"), scripted(answer({})).generate, "use the featured layout");
    expect(res).toMatchObject({ source: "deterministic", intent: "layout-only" });
  });
});

describe("the chat operation that sets a layout", () => {
  const ctx = (doc: PortfolioDoc) => contextFor(doc, []);
  it("sets a registered layout and leaves the content alone", () => {
    const doc = makeDoc();
    const projects = find(doc, "projects");
    const r = applyDocOp(doc, { op: "set_layout", facetId: projects.id, layout: "projects.featured" }, ctx(doc));
    expect(r.outcome.ok).toBe(true);
    expect(find(r.doc, "projects").design?.variant).toBe("projects.featured");
    expect(find(r.doc, "projects").data).toEqual(projects.data);
    expect(r.outcome.message).toMatch(/Featured/);
  });

  it("refuses an id that is not a layout of that kind of section, and an unknown section", () => {
    const doc = makeDoc();
    const projects = find(doc, "projects");
    for (const layout of ["experience.rows", "projects.nope", "", undefined, "__proto__", "x".repeat(200)]) {
      const r = applyDocOp(doc, { op: "set_layout", facetId: projects.id, layout }, ctx(doc));
      expect(r.outcome.ok, String(layout)).toBe(false);
      expect(r.doc).toBe(doc);
    }
    expect(applyDocOp(doc, { op: "set_layout", facetId: "nope-1", layout: "projects.featured" }, ctx(doc)).outcome.ok).toBe(false);
  });
});

describe("usage is measured with the provider's numbers, and kept apart from estimates", () => {
  it("adds up the provider's counts over the calls of one operation", async () => {
    const m = createMeter("design-regenerate", "us.amazon.nova-pro-v1:0");
    await m.track(1000, async () => ({ usage: { inputTokens: 300, outputTokens: 40, totalTokens: 340, cachedInputTokens: 10 } }));
    await m.track(500, async () => ({ usage: { inputTokens: 100, outputTokens: 20 } }));
    const r = m.finish({ loadedSkillIds: ["section.projects"], intent: "layout-open" });
    expect(r).toMatchObject({ operation: "design-regenerate", calls: 2, model: "us.amazon.nova-pro-v1:0", contextChars: 1500, fallback: false, intent: "layout-open", loadedSkillIds: ["section.projects"] });
    expect(r.tokens).toEqual({ source: "provider", input: 400, output: 60, total: 460, cached: 10 });
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("falls back to an estimate, labelled as one, when a call reports no usage", async () => {
    const m = createMeter("chat-turn");
    await m.track(4000, async () => ({ usage: undefined }));
    const r = m.finish();
    expect(r.tokens).toEqual({ source: "estimated", input: 1000, output: 0, total: 1000, cached: null });
  });

  it("counts a failed call and never lets a measuring error escape", async () => {
    const m = createMeter("design-regenerate");
    await expect(m.track(100, async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    m.fail(NaN, -5);
    m.note(Infinity, { inputTokens: "many" }, NaN);
    const r = m.finish({ loadedSkillIds: ["../x", 5 as never] });
    expect(r.calls).toBe(3);
    expect(r.loadedSkillIds).toEqual([]);
    expect(() => recordUsage(null as never)).not.toThrow();
    expect(() => recordUsage({ operation: "x y", calls: -1 } as never)).not.toThrow();
  });

  it("records no text: unknown fields, prompts and replies are dropped, and the log holds counts only", () => {
    const dirty = { operation: "chat-turn", calls: 1, latencyMs: 12, loadedSkillIds: ["section.hero"], tokens: { source: "provider", input: 1, output: 2, total: 3, cached: null }, prompt: "my secret résumé", reply: "text", email: "a@example.com", model: "us.amazon.nova-pro-v1:0", intent: "general" };
    const clean = sanitizeRecord(dirty)!;
    expect(Object.keys(clean).sort()).toEqual(["calls", "intent", "latencyMs", "loadedSkillIds", "model", "operation", "tokens"]);
    expect(JSON.stringify(clean)).not.toMatch(/secret|example\.com|reply/);
    expect(sanitizeRecord({ ...dirty, model: "a model with spaces and <script>" })).not.toHaveProperty("model");
    recordUsage(clean);
    expect(JSON.stringify(recentUsage())).not.toMatch(/secret|example\.com/);
    expect(estimatedUsage(400).source).toBe("estimated");
  });
});
