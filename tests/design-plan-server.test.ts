import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { chooseDesign, designPlanInstructions, designPlanPrompt, planInstructions } from "@/lib/server/ai/design-plan";
import { regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { isPinned, withLayout } from "@/lib/skills/design-apply";
import { planDesign } from "@/lib/skills/director";
import { richDoc } from "./helpers/rich-doc";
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
describe("the director's one model call", () => {
  const doc = richDoc();
  it("reads wishes that name a direction, a motion, a profession or a layout with no model call", async () => {
    for (const wish of ["make it brutalist", "no animations", "for a photographer", "editorial with a fade"]) {
      const s = scripted("{}");
      const r = await chooseDesign(doc, wish, s.generate);
      expect(r.source, wish).toBe("rules");
      expect(r.calls).toBe(0);
      expect(s.calls()).toBe(0);
    }
  });
  it("makes no call for empty wishes, and none when AI is off", async () => {
    const s = scripted("{}");
    expect((await chooseDesign(doc, "", s.generate)).calls).toBe(0);
    expect((await chooseDesign(doc, "something warm and honest", null)).calls).toBe(0);
    expect(s.calls()).toBe(0);
  });
  it("makes exactly one call for a wish nothing could read, and keeps only registered ids", async () => {
    const s = scripted('Sure! {"direction":"luxury","motion":"rise","profession":"architect","css":"body{}"}');
    const r = await chooseDesign(doc, "something warm and honest", s.generate);
    expect(r).toEqual({ choice: { direction: "luxury", motion: "rise", profession: "architect" }, source: "model", calls: 1 });
    expect(s.calls()).toBe(1);
  });
  it("treats an unusable reply, a failed call and invented ids as no choice, and the plan still works", async () => {
    for (const reply of ["I cannot help", "{}", '{"direction":"neon-hacker"}', new Error("throttled")]) {
      const r = await chooseDesign(doc, "something warm and honest", scripted(reply).generate);
      expect(r.choice).toEqual({});
      expect(r.source).toBe("none");
      expect(planDesign(doc, { choice: r.choice }).doc).toBeTruthy();
    }
  });
  it("sends the plan instructions, the menus and no portfolio content", () => {
    const text = designPlanInstructions({ ...doc, profession: "photographer" });
    expect(text).toContain("Choose from the menus only");
    expect(text).toContain("Profession (photographer) rules:");
    expect(text).toContain("brutalist:");
    expect(text).toContain("hover-lift:");
    // Foundation and motion rules are enforced by code and never sent.
    expect(text).not.toMatch(/prefers-reduced-motion|containerBreakpoints|minTextContrast|## foundation|## motion/);
    const prompt = designPlanPrompt(doc, "make it warm");
    expect(prompt).not.toContain("Campus lab");
    expect(prompt).not.toContain(doc.profile.bio.slice(0, 30));
    expect(planInstructions().length).toBeGreaterThan(200);
  });
  it("leaves out the profession's rules when no profession is known", () => {
    const blank = { ...docFromPreset("blank", false), blocks: [] } as PortfolioDoc;
    expect(designPlanInstructions(blank)).not.toContain("Profession (");
  });
  it("stays compact: the whole system message is well under 6,000 characters", () => {
    expect(designPlanInstructions({ ...doc, profession: "photographer" }).length).toBeLessThan(6000);
  });
});
describe("layouts chosen by Prism AI are automatic, layouts chosen by the person are pinned", () => {
  const base = () => {
    const d = docFromPreset("blank", false);
    return { ...d, profile: { ...d.profile, name: "A B" }, blocks: [createBlock("projects", "Projects", { items: [{ title: "One", summary: "Two" }, { title: "Three", summary: "Four" }] })] } as PortfolioDoc;
  };
  const reply = (variantId: string) => JSON.stringify({ background: "plain", align: "left", spacing: "regular", buttonStyle: "solid", buttonShape: "rounded", cardSize: "medium", cta: null, variantId, reason: "Fits." });
  it("marks a layout the model chose with auto, and never with a pin", async () => {
    const doc = base();
    const s = scripted(reply("projects.featured"));
    const r = await regenerateSection(doc, doc.blocks[0], s.generate, { text: false, design: true, wishes: "make it feel editorial" });
    expect(r.ok).toBe(true);
    const after = (r as { patches: { after: { variant?: string; auto?: true } }[] }).patches[0].after;
    expect(after.variant).toBe("projects.featured");
    expect(after.auto).toBe(true);
    expect(s.calls()).toBe(1);
  });
  it("does not mark a layout the person named in words", async () => {
    const doc = base();
    const s = scripted(reply("projects.featured"));
    const r = await regenerateSection(doc, doc.blocks[0], s.generate, { text: false, design: true, wishes: "show it as a featured layout" });
    const after = (r as { patches: { after: { variant?: string; auto?: true } }[] }).patches[0].after;
    expect(after.variant).toBe("projects.featured");
    expect(after.auto).toBeUndefined();
    expect(s.calls()).toBe(0);
  });
  it("keeps a layout the person chose and keeps an automatic one's mark when only the style changes", async () => {
    const doc = base();
    const pinned = { ...doc, blocks: [{ ...doc.blocks[0], design: withLayout(doc.blocks[0], "projects.alternating") }] };
    expect(isPinned(pinned.blocks[0])).toBe(true);
    const s = scripted(reply("projects.featured"));
    const r = await regenerateSection(pinned, pinned.blocks[0], s.generate, { text: false, design: true, wishes: "a calmer look" });
    const after = (r as { patches: { after: { variant?: string; auto?: true } }[] }).patches[0]?.after;
    expect(after?.variant ?? "projects.alternating").toBe("projects.alternating");
    expect(after?.auto).toBeUndefined();
    const auto = { ...doc, blocks: [{ ...doc.blocks[0], design: withLayout(doc.blocks[0], "projects.alternating", { auto: true }) }] };
    const s2 = scripted(reply("projects.alternating"));
    const r2 = await regenerateSection(auto, auto.blocks[0], s2.generate, { text: false, design: true, wishes: "a calmer look" });
    const after2 = (r2 as { patches: { after: { variant?: string; auto?: true } }[] }).patches[0]?.after;
    expect(after2?.auto ?? true).toBe(true);
  });
});
