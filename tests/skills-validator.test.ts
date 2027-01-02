import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compatibleVariants } from "@/lib/skills/selector";
import { parseDecision, validateDecision } from "@/lib/skills/validator";
import { ROOT, readTree } from "../scripts/lib/skills-build.mjs";
import { validateSkillTree } from "../scripts/lib/skills-validate.mjs";

type Tree = ReturnType<typeof readTree>;
const base = () => structuredClone(readTree()) as Tree;
const heroOf = (t: Tree) => t.skills.find((s) => s.dir === "sections/hero")!;
const integrityOf = (t: Tree) => t.skills.find((s) => s.dir === "quality/content-integrity")!;
const meta = (s: { metadata: unknown }) => s.metadata as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const errorsAfter = (change: (t: Tree) => void) => {
  const t = base();
  change(t);
  return validateSkillTree(t).errors;
};
const expectError = (change: (t: Tree) => void, fragment: string) => {
  const errors = errorsAfter(change);
  expect(errors.some((e: string) => e.includes(fragment)), `expected an error containing "${fragment}", got:\n${errors.join("\n")}`).toBe(true);
};
const variant = (t: Tree, file: string) => heroOf(t).variants.find((v) => v.file === file)!.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("skill tree validation refuses broken skills", () => {
  it("accepts the real tree", () => expect(errorsAfter(() => {})).toEqual([]));

  it("duplicate skill ids", () => expectError((t) => t.skills.push(structuredClone(heroOf(t))), "already used"));
  it("duplicate variant ids", () => expectError((t) => heroOf(t).variants.push({ file: "split2.json", data: structuredClone(variant(t, "split.json")) }), "already used"));
  it("an id that does not match the folder", () => expectError((t) => { meta(heroOf(t)).id = "section.heroes"; }, 'id must be "section.hero"'));
  it("a variant id that does not match its file", () => expectError((t) => { variant(t, "split.json").id = "hero.other"; }, 'id must be "hero.split"'));
  it("a missing dependency", () => expectError((t) => { meta(heroOf(t)).dependencies = ["quality.nope"]; }, "does not exist"));
  it("a skill that depends on itself", () => expectError((t) => { meta(heroOf(t)).dependencies = ["section.hero"]; }, "cannot depend on itself"));
  it("a section skill depending on another section skill", () => {
    expectError((t) => {
      const other = structuredClone(heroOf(t));
      other.dir = "sections/about";
      meta(other).id = "section.about";
      t.skills.push(other);
      meta(heroOf(t)).dependencies = ["section.about"];
    }, "must be a quality or foundation skill");
  });
  it("circular dependencies", () => {
    expectError((t) => {
      const other = structuredClone(integrityOf(t));
      other.dir = "quality/other";
      meta(other).id = "quality.other";
      meta(other).dependencies = ["quality.content-integrity"];
      meta(integrityOf(t)).dependencies = ["quality.other"];
      t.skills.push(other);
    }, "circular reference");
  });
  it("a renderer the app does not support", () => expectError((t) => { variant(t, "split.json").renderer.component = "marquee"; }, "not a supported renderer"));
  it("a renderer setting the app does not have", () => expectError((t) => { variant(t, "split.json").renderer.config = { columns: "3" }; }, 'has no setting "columns"'));
  it("a layout kept in design.variant that names another layout", () => expectError((t) => { variant(t, "split.json").renderer.config = { variant: "hero.centered" }; }, "renderer config must be"));
  it("a renderer setting the app does not have", () => expectError((t) => { variant(t, "split.json").renderer.config = { layout: "wide" }; }, "renderer config must be"));
  it("an override key that is not in the vocabulary", () => expectError((t) => { variant(t, "split.json").allowedOverrides = ["fontFamily"]; }, "variants/split.json"));
  it("a default value that is not a listed value", () => expectError((t) => { variant(t, "split.json").defaults = { density: "huge" }; }, "variants/split.json"));
  it("a fallback variant that is not one of the variants", () => expectError((t) => { meta(heroOf(t)).fallbackVariant = "hero.nope"; }, "not one of this skill's variants"));
  it("variants on a skill that is not a section skill", () => expectError((t) => { integrityOf(t).variants.push({ file: "x.json", data: { ...structuredClone(variant(t, "split.json")), id: "content-integrity.x" } }); }, "only section skills have variants"));
  it("a section skill with no variants", () => expectError((t) => { heroOf(t).variants = []; }, "needs at least one variant"));
  it("a section skill with no example", () => expectError((t) => { heroOf(t).examples = []; }, "needs examples/example.json"));
  it("an example that names a variant the skill does not have", () => expectError((t) => { (heroOf(t).examples[0].data as Record<string, unknown>).variantId = "hero.fancy"; }, "is not a variant of this skill"));
  it("an example that uses an override the variant does not allow", () => expectError((t) => { (heroOf(t).examples[0].data as Record<string, unknown>).overrides = { alignment: "left" }; }, "not allowed"));
  it("a missing required heading", () => expectError((t) => { heroOf(t).skillMd = heroOf(t).skillMd!.replace("## Accessibility", "## Notes"); }, 'missing the "Accessibility" section'));
  it("a repeated heading", () => expectError((t) => { heroOf(t).skillMd += "\n## Purpose\nAgain.\n"; }, "appears twice"));
  it("an oversize skill", () => expectError((t) => { heroOf(t).skillMd = heroOf(t).skillMd!.replace("## Purpose\n", `## Purpose\n${"Long text. ".repeat(500)}\n`); }, "over the limit"));
  it("a skill whose front matter name is not its id", () => expectError((t) => { heroOf(t).skillMd = heroOf(t).skillMd!.replace("name: section.hero", "name: hero"); }, "front matter name must equal"));
  it("a skill whose front matter description differs from its metadata", () => expectError((t) => { heroOf(t).skillMd = heroOf(t).skillMd!.replace(/description: ".*"/, 'description: "Something else."'); }, "description must equal"));
  it("a skill with no SKILL.md", () => expectError((t) => { heroOf(t).skillMd = null; }, "has no SKILL.md"));
  it("a version that is not x.y.z", () => expectError((t) => { meta(heroOf(t)).version = "1.0"; }, "metadata.json"));
  it("a profession, direction or section the manifest does not know", () => {
    expectError((t) => { meta(heroOf(t)).appliesTo.professions = ["astronaut"]; }, "not in manifest.json");
    expectError((t) => { meta(heroOf(t)).appliesTo.directions = ["vaporwave"]; }, "not in manifest.json");
    expectError((t) => { meta(heroOf(t)).appliesTo.sections = ["carousel"]; }, "not a section type");
  });
  it("a section skill that claims every section", () => expectError((t) => { meta(heroOf(t)).appliesTo.sections = ["*"]; }, "must name its section types"));
  it("a metadata key that is a typo", () => expectError((t) => { meta(heroOf(t)).dependancies = []; }, "metadata.json"));
  it("a path in place of an id", () => {
    expectError((t) => { meta(heroOf(t)).id = "../../etc/passwd"; }, "metadata.json");
    expectError((t) => { heroOf(t).dir = "sections/../x"; }, "must be skills/<category folder>");
    expectError((t) => { meta(heroOf(t)).dependencies = ["../quality/content-integrity"]; }, "metadata.json");
  });
  it("stray files and folders", () => expectError((t) => { t.stray = ["skills/notes.txt"]; }, "is not part of a skill"));
  it("files that are not valid JSON", () => expectError((t) => { t.readErrors = ["skills/sections/hero/metadata.json: is not valid JSON (Unexpected token)"]; }, "not valid JSON"));
  it("the same instruction written in two skills", () => {
    const line = "Keep every label short, plain and specific to the person's own words.";
    expectError((t) => {
      heroOf(t).skillMd = heroOf(t).skillMd!.replace("## Content rules\n", `## Content rules\n- ${line}\n`);
      integrityOf(t).skillMd = integrityOf(t).skillMd!.replace("## Rules\n", `## Rules\n- ${line}\n`);
    }, "duplicated instruction");
  });
  it("a main skill that is too long or missing sections", () => {
    expectError((t) => { t.main.text += `\n${"More orchestration text. ".repeat(100)}\n`; }, "over the limit");
    expectError((t) => { t.main.text = t.main.text.replace("## Never", "## Avoid"); }, 'missing the "Never" section');
  });
  it("a manifest that is not valid", () => expectError((t) => { (t as { manifest: unknown }).manifest = { schemaVersion: 2 }; }, "skills/manifest.json"));
});

describe("a model's decision is checked before it is used", () => {
  const hero = { section: "hero" };

  it("accepts a valid decision, including the one in the skill's example", () => {
    const d = validateDecision({ section: "hero", variantId: "hero.centered", overrides: { density: "balanced" } }, hero);
    expect(d).toMatchObject({ source: "model", variantId: "hero.centered", overrides: { density: "balanced" }, design: { spacing: "regular" }, problems: [] });
    const example = JSON.parse(readFileSync(path.join(ROOT, "skills/sections/hero/examples/example.json"), "utf8"));
    expect(validateDecision(example, hero)).toMatchObject({ source: "model", problems: [] });
  });

  it("reads a decision out of text around JSON, and nothing else", () => {
    expect(validateDecision('Here you go: {"section":"hero","variantId":"hero.split"} thanks', hero)).toMatchObject({ source: "model", variantId: "hero.split" });
    for (const bad of ["no json here", "{not json}", "", "[]", "42", null, undefined, { section: "hero" }, { variantId: "hero.split" }]) {
      expect(validateDecision(bad, hero), String(bad)).toMatchObject({ source: "fallback", variantId: "hero.split" });
    }
    expect(parseDecision("{}").ok).toBe(false);
  });

  it("replaces a variant that is not registered, for this section or available, with the fallback", () => {
    for (const id of ["hero.fancy", "about.prose", "hero.split/../x", "../../etc/passwd", "__proto__", "constructor", "hero.SPLIT", "https://evil.example/x.css", "<script>alert(1)</script>", "hero.split\n", "a".repeat(500)]) {
      const d = validateDecision({ section: "hero", variantId: id }, hero);
      expect(d, id).toMatchObject({ source: "fallback", variantId: "hero.split" });
      // A message never repeats more than a short piece of untrusted text.
      expect(d.problems.join(" ").length, id).toBeLessThan(140);
    }
  });

  it("refuses a decision meant for another section", () => {
    expect(validateDecision({ section: "about", variantId: "hero.split" }, hero)).toMatchObject({ source: "fallback", variantId: "hero.split" });
  });

  it("drops an override the variant does not allow, does not know or gives a wrong value, and keeps the valid ones", () => {
    const d = validateDecision({ section: "hero", variantId: "hero.split", overrides: { alignment: "left", css: "color:red", density: "huge", buttonShape: "pill", background: "tint" } }, hero);
    expect(d).toMatchObject({ source: "model", overrides: { buttonShape: "pill", background: "tint" } });
    expect(Object.keys((d as { overrides: object }).overrides).sort()).toEqual(["background", "buttonShape"]);
    expect(d.problems).toHaveLength(3);
  });

  it("cannot be tricked by prototype keys or odd override shapes", () => {
    const viaJson = validateDecision('{"section":"hero","variantId":"hero.split","overrides":{"__proto__":"x","constructor":"y","density":"balanced"}}', hero);
    expect(viaJson).toMatchObject({ source: "model", overrides: { density: "balanced" } });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    for (const overrides of ["density", 5, ["density"], null]) expect(validateDecision({ section: "hero", variantId: "hero.split", overrides }, hero), JSON.stringify(overrides)).toMatchObject({ variantId: "hero.split" });
  });

  it("keeps a section that has no skill exactly as it is", () => {
    expect(validateDecision({ section: "nope", variantId: "nope.grid" }, { section: "nope" })).toMatchObject({ source: "legacy", variantId: null });
    expect(validateDecision({}, { section: "__proto__" })).toMatchObject({ source: "legacy", variantId: null });
  });

  it("filters the menu by profession and direction without excluding the hero from anyone", () => {
    expect(compatibleVariants({ section: "hero" }).map((v) => v.id)).toEqual(["hero.split", "hero.centered", "hero.statement"]);
    expect(compatibleVariants({ section: "hero", profession: "developer", direction: "technical" })).toHaveLength(3);
    expect(compatibleVariants({ section: "hero", profession: "not-a-profession" })).toHaveLength(3);
    expect(compatibleVariants({ section: "nope" })).toEqual([]);
  });
});
