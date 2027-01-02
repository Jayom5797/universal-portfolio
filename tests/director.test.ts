import { describe, expect, it } from "vitest";
import { parseDoc } from "@/lib/doc";
import { designOf } from "@/lib/design";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { themeAttrs, themeStyle } from "@/lib/themes";
import { contentSignature } from "@/lib/quality/checks";
import { DIRECTIONS, PROFESSIONS, MOTIONS, detectProfession, getDirection } from "@/lib/skills/config";
import { currentLayoutId, isPinned, withLayout } from "@/lib/skills/design-apply";
import { assignRhythm, interpretWishes, parseChoice, planDesign, recommendDirection } from "@/lib/skills/director";
import { layoutFits, RULE_IDS } from "@/lib/skills/layout-fit";
import { catalog } from "@/lib/skills/generated/catalog.generated";
import { richDoc } from "./helpers/rich-doc";
const layoutsOf = (doc: PortfolioDoc) => doc.blocks.map((b) => currentLayoutId(b));
/** What a reader could see of a plan: the page tokens, the root attributes, and every section's design. */
const signature = (doc: PortfolioDoc) => JSON.stringify({ style: themeStyle(doc.theme), attrs: themeAttrs(doc.theme), designs: doc.blocks.map((b) => b.design ?? null) });
describe("design directions", () => {
  const rich = richDoc();
  it("registers fifteen directions and fifteen professions and ten motions", () => {
    expect(DIRECTIONS).toHaveLength(15);
    expect(PROFESSIONS).toHaveLength(15);
    expect(MOTIONS).toHaveLength(10);
  });
  it("gives every direction an observable difference from no direction and from every other direction", () => {
    const seen = new Map<string, string>();
    const plain = JSON.stringify(themeStyle(rich.theme));
    for (const d of DIRECTIONS) {
      const plan = planDesign(rich, { choice: { direction: d.id } });
      expect(plan.direction).toBe(d.id);
      expect(JSON.stringify(themeStyle(plan.doc.theme)), `${d.id} tokens`).not.toBe(plain);
      expect(themeAttrs(plan.doc.theme)["data-direction"]).toBe(d.id);
      const sig = signature(plan.doc);
      expect(seen.get(sig), `${d.id} looks the same as ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, d.id);
    }
    expect(seen.size).toBe(15);
  });
  it("changes the theme only when the direction cannot be drawn with it, and reports it", () => {
    for (const d of DIRECTIONS) {
      const plan = planDesign(rich, { choice: { direction: d.id } });
      expect(d.config.themes).toContain(plan.doc.theme.id);
      expect(d.config.avoid.modes).not.toContain(plan.doc.theme.mode);
      expect(d.config.avoid.accents).not.toContain(plan.doc.theme.accent);
      if (plan.doc.theme.id !== rich.theme.id) expect(plan.notes.join(" ")).toContain("Theme changed");
    }
  });
  it("never changes a word of content, the order, or the visibility of sections", () => {
    for (const d of DIRECTIONS) for (const p of PROFESSIONS) {
      const plan = planDesign(rich, { choice: { direction: d.id, profession: p.id } });
      expect(contentSignature(plan.doc)).toBe(contentSignature(rich));
    }
  });
  it("passes every quality check for every direction and theme, light and dark", () => {
    for (const d of DIRECTIONS) for (const mode of ["light", "dark"] as const) for (const id of ["minimal", "editorial", "technical", "showcase"] as const) {
      const plan = planDesign({ ...rich, theme: { ...rich.theme, id, mode } }, { choice: { direction: d.id } });
      expect(plan.findings.filter((f) => f.severity === "error"), `${d.id}/${id}/${mode}`).toEqual([]);
    }
  });
  it("is idempotent: planning a planned page changes nothing", () => {
    for (const d of DIRECTIONS) {
      const once = planDesign(rich, { choice: { direction: d.id } });
      const twice = planDesign(once.doc, { choice: { direction: d.id } });
      expect(twice.doc, d.id).toEqual(once.doc);
      expect(twice.changed).toBe(false);
    }
  });
  it("keeps the strong bands, side-by-side tints and composition rules on every direction", () => {
    for (const d of DIRECTIONS) {
      const doc = planDesign(richDoc(["hero", "about", "skills", "projects", "experience", "education", "achievements", "gallery", "testimonials", "links", "contact"]), { choice: { direction: d.id } }).doc;
      const bg = doc.blocks.map((b) => designOf(b).background);
      expect(bg.filter((b) => b === "accent" || b === "contrast").length, d.id).toBeLessThanOrEqual(2);
      bg.forEach((b, i) => {
        if (i) {
          expect(!(["accent", "contrast"].includes(b) && ["accent", "contrast"].includes(bg[i - 1])), `${d.id} strong ${i}`).toBe(true);
          expect(!(b === "tint" && bg[i - 1] === "tint"), `${d.id} tint ${i}`).toBe(true);
        }
      });
    }
  });
});
describe("professions", () => {
  const rich = richDoc();
  it("recommends directions that exist, and a first direction for each", () => {
    for (const p of PROFESSIONS) {
      expect(recommendDirection(p.id), p.id).toBeTruthy();
      for (const d of p.config.directions) expect(getDirection(d), `${p.id}: ${d}`).toBeTruthy();
    }
  });
  it("produces a distinct plan for each profession on the same content", () => {
    const seen = new Map<string, string>();
    for (const p of PROFESSIONS) {
      const plan = planDesign(richDoc(["hero", "about", "skills", "projects", "gallery", "testimonials", "contact"]), { choice: { profession: p.id }, saveProfession: true });
      expect(plan.doc.profession).toBe(p.id);
      const sig = JSON.stringify([plan.direction, plan.layouts.map((l) => l.to), plan.doc.blocks.find((b) => b.type === "contact")?.design?.cta, plan.suggestions, signature(plan.doc)]);
      expect(seen.get(sig), `${p.id} equals ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, p.id);
    }
  });
  it("adds a contact button only from the profession's words and the person's real targets", () => {
    const plan = planDesign(rich, { choice: { profession: "photographer" } });
    const cta = plan.doc.blocks.find((b) => b.type === "contact")!.design?.cta;
    expect(cta).toEqual({ label: "Work with me", target: "email" });
    const none = planDesign({ ...rich, profile: { ...rich.profile, email: "", links: [] } }, { choice: { profession: "photographer" } });
    expect(none.doc.blocks.find((b) => b.type === "contact")!.design?.cta ?? null).toBeNull();
  });
  it("suggests missing sections and never adds one", () => {
    const plan = planDesign(richDoc(["hero", "about", "contact"]), { choice: { profession: "photographer" } });
    expect(plan.suggestions.join(" ")).toContain("Gallery");
    expect(plan.doc.blocks.map((b) => b.type)).toEqual(["hero", "about", "contact"]);
  });
  it("emphasises the alternative section when the priority one is empty, without adding content", () => {
    const doc = richDoc(["hero", "projects", "gallery", "contact"]);
    const emptied = { ...doc, blocks: doc.blocks.map((b) => (b.type === "projects" ? { ...b, data: { items: [] } } : b)) };
    const plan = planDesign(emptied, { choice: { profession: "photographer" } });
    expect(plan.notes.join(" ")).toContain("Gallery has more room");
    expect(designOf(plan.doc.blocks.find((b) => b.type === "gallery")!).spacing).toBe("roomy");
    expect(contentSignature(plan.doc)).toBe(contentSignature(emptied));
  });
  it("reads the profession from the template, then the headline, and says where it came from", () => {
    expect(detectProfession(docFromPreset("developer", false))).toEqual({ id: "software-developer", source: "template" });
    expect(detectProfession({ ...richDoc(), profession: "architect" })).toEqual({ id: "architect", source: "chosen" });
    const doc = richDoc();
    expect(detectProfession({ ...doc, profile: { ...doc.profile, headline: "Freelance graphic designer" } })?.id).toBe("graphic-designer");
    expect(detectProfession({ ...doc, profile: { ...doc.profile, headline: "Hello", bio: "" } })).toBeNull();
  });
});
describe("pinned and automatic layouts", () => {
  const rich = richDoc(["hero", "about", "skills", "projects", "experience", "gallery", "testimonials", "contact"]);
  const pinProjects = (doc: PortfolioDoc, id: string) => ({ ...doc, blocks: doc.blocks.map((b) => (b.type === "projects" ? { ...b, design: withLayout(b, id) } : b)) });
  it("marks layouts it chooses as automatic and keeps them replaceable", () => {
    const plan = planDesign(rich, { choice: { profession: "photographer" } });
    const auto = plan.doc.blocks.filter((b) => b.design?.auto);
    expect(auto.length).toBeGreaterThan(0);
    for (const b of auto) expect(isPinned(b)).toBe(false);
    const other = planDesign(plan.doc, { choice: { profession: "student", direction: "technical" } });
    expect(layoutsOf(other.doc)).not.toEqual(layoutsOf(plan.doc));
  });
  it("never replaces a layout the person chose, for any direction or profession", () => {
    const pinned = pinProjects(rich, "projects.featured");
    for (const d of DIRECTIONS) for (const p of PROFESSIONS.slice(0, 5)) {
      const plan = planDesign(pinned, { choice: { direction: d.id, profession: p.id } });
      const b = plan.doc.blocks.find((x) => x.type === "projects")!;
      expect(b.design?.variant, `${d.id}/${p.id}`).toBe("projects.featured");
      expect(b.design?.auto).toBeUndefined();
      expect(plan.pinnedBlockIds).toContain(b.id);
      expect(plan.findings.filter((f) => f.check === "pins-kept")).toEqual([]);
    }
  });
  it("keeps the hero's older layout setting as a choice of the person", () => {
    const doc = { ...rich, blocks: rich.blocks.map((b) => (b.type === "hero" ? { ...b, data: { ...b.data, layout: "center" } } : b)) };
    const plan = planDesign(doc, { choice: { direction: "editorial" } });
    expect(currentLayoutId(plan.doc.blocks[0])).toBe("hero.centered");
  });
  it("replaces a pinned layout only when the person asks for another in words", () => {
    const pinned = pinProjects(rich, "projects.featured");
    const wishes = interpretWishes(pinned, "show my projects as a card grid");
    expect(wishes.layouts).toEqual([{ blockId: pinned.blocks.find((b) => b.type === "projects")!.id, section: "projects", variantId: "projects.card-grid" }]);
    const plan = planDesign(pinned, { layouts: wishes.layouts });
    const b = plan.doc.blocks.find((x) => x.type === "projects")!;
    expect(currentLayoutId(b)).toBe("projects.card-grid");
    expect(plan.findings.filter((f) => f.check === "pins-kept")).toEqual([]);
    const named = planDesign(pinProjects(rich, "projects.featured"), { layouts: [{ blockId: b.id, section: "projects", variantId: "projects.alternating" }] });
    expect(isPinned(named.doc.blocks.find((x) => x.type === "projects")!)).toBe(true);
  });
  it("chooses only layouts that fit the content", () => {
    for (const d of DIRECTIONS) {
      const doc = planDesign(rich, { choice: { direction: d.id } }).doc;
      for (const b of doc.blocks) if (b.design?.variant) expect(layoutFits(b.design.variant, b, { profile: doc.profile }), `${d.id}: ${b.design.variant}`).toBe(true);
    }
  });
  it("has a content rule for every layout that is not a section's default", () => {
    const defaults = new Set(catalog.map((s) => s.fallbackVariant));
    const all = catalog.flatMap((s) => s.variants.map((v) => v.id));
    expect(all).toHaveLength(60);
    for (const id of all) if (!defaults.has(id)) expect(RULE_IDS, id).toContain(id);
    for (const id of RULE_IDS) expect(all, id).toContain(id);
  });
  it("leaves layouts alone when there is no direction and no profession", () => {
    const auto = planDesign(rich, { choice: { direction: "editorial" } }).doc;
    const base = { ...auto, theme: { ...auto.theme, direction: undefined }, profession: undefined };
    const plan = planDesign({ ...base, profile: { ...base.profile, headline: "", bio: "" } });
    expect(layoutsOf(plan.doc)).toEqual(layoutsOf(auto));
    expect(plan.notes.join(" ")).toContain("No direction or profession");
  });
});
describe("wishes and the model's reply", () => {
  const doc = richDoc();
  it("reads directions, motions, professions and layouts without a model", () => {
    expect(interpretWishes(doc, "make it brutalist").choice.direction).toBe("brutalist");
    expect(interpretWishes(doc, "a calm editorial look").choice.direction).toBe("editorial");
    expect(interpretWishes(doc, "no animations please").choice.motion).toBe("still");
    expect(interpretWishes(doc, "cinematic animation").choice).toEqual({ motion: "cinematic" });
    expect(interpretWishes(doc, "this is for a photographer").choice.profession).toBe("photographer");
    expect(interpretWishes(doc, "make it brutalist").needsAi).toBe(false);
  });
  it("asks the model only when nothing was understood", () => {
    expect(interpretWishes(doc, "").needsAi).toBe(false);
    expect(interpretWishes(doc, undefined).needsAi).toBe(false);
    expect(interpretWishes(doc, "something warm and honest").needsAi).toBe(true);
  });
  it("does not read a layout word as a layout request for the wrong section", () => {
    expect(interpretWishes(doc, "use cards").layouts).toEqual([]);
  });
  it("keeps only registered ids from a model reply and ignores everything else", () => {
    expect(parseChoice({ direction: "luxury", motion: "rise", profession: "architect", extra: "x" })).toEqual({ direction: "luxury", motion: "rise", profession: "architect" });
    expect(parseChoice({ direction: "neon-hacker", motion: "<script>", profession: 5 })).toEqual({});
    for (const bad of [null, undefined, "text", 3, [], [{ direction: "luxury" }]]) expect(parseChoice(bad)).toEqual({});
    expect(parseChoice({ direction: "__proto__" })).toEqual({});
    expect(parseChoice({ direction: "constructor" })).toEqual({});
  });
  it("falls back to the deterministic plan when the reply is unusable", () => {
    const a = planDesign(doc, { choice: parseChoice("not json") });
    const b = planDesign(doc, {});
    expect(a.doc).toEqual(b.doc);
  });
  it("applies a saved motion, and drops one the direction cannot use", () => {
    const plan = planDesign(doc, { choice: { motion: "rise" } });
    expect(plan.doc.theme.motion).toBe("rise");
    expect(themeAttrs(plan.doc.theme)["data-motion"]).toBe("rise");
    const brutal = planDesign(plan.doc, { choice: { direction: "brutalist" } });
    expect(brutal.doc.theme.motion).toBeUndefined();
    expect(themeAttrs(brutal.doc.theme)["data-motion"]).toBe("still");
  });
});
describe("page rhythm", () => {
  it("follows the pattern and obeys the page rules for any run of sections", () => {
    const types = ["hero", "about", "skills", "projects", "experience", "education", "gallery", "testimonials", "links", "contact"];
    for (const id of ["flat", "alternate", "banded", "punctuated"]) {
      const bg = assignRhythm(types, id);
      expect(bg[0]).toBe("plain");
      expect(bg.filter((b) => b === "accent" || b === "contrast").length).toBeLessThanOrEqual(2);
      bg.forEach((b, i) => { if (i) { expect(b === "tint" && bg[i - 1] === "tint").toBe(false); expect(["accent", "contrast"].includes(b) && ["accent", "contrast"].includes(bg[i - 1])).toBe(false); } });
    }
  });
});
describe("compatibility with saved portfolios", () => {
  it("reads portfolios with no direction, motion, profession or auto mark exactly as before", () => {
    const r = parseDoc(docFromPreset("developer", true));
    expect(r.ok).toBe(true);
    const doc = (r as { doc: PortfolioDoc }).doc;
    expect(doc.theme.direction).toBeUndefined();
    expect(doc.profession).toBeUndefined();
    expect(themeAttrs(doc.theme)).toEqual({});
  });
  it("round-trips the new fields and ignores unregistered ids when drawing", () => {
    const planned = planDesign(richDoc(), { choice: { direction: "luxury", motion: "fade", profession: "architect" }, saveProfession: true }).doc;
    const r = parseDoc(JSON.parse(JSON.stringify(planned)));
    expect(r.ok).toBe(true);
    expect((r as { doc: PortfolioDoc }).doc).toEqual(planned);
    expect(themeAttrs({ ...planned.theme, direction: "no-such", motion: "no-such" })).toEqual({});
    expect(JSON.stringify(themeStyle({ ...planned.theme, direction: "no-such" }))).toBe(JSON.stringify(themeStyle({ ...planned.theme, direction: undefined })));
  });
  it("plans the seven templates without error and without touching content", () => {
    for (const id of ["developer", "mechanical", "architecture", "research", "teaching", "finance", "winter-wrap", "blank"]) {
      const doc = docFromPreset(id, true);
      const plan = planDesign(doc, {});
      expect(contentSignature(plan.doc), id).toBe(contentSignature(doc));
      expect(plan.findings.filter((f) => f.severity === "error"), id).toEqual([]);
    }
  });
});
