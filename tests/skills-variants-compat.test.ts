import { describe, expect, it } from "vitest";
import { sameDesign, designOf, designAttrs, DEFAULT_DESIGN } from "@/lib/design";
import { createBlock, parseDoc } from "@/lib/doc";
import { docFromPreset, presets } from "@/lib/presets";
import { blockDesign, portfolioDoc, type PortfolioDoc } from "@/lib/schema";
import { resolveVariantId } from "@/lib/skills/fallback";

/** A portfolio saved before layouts existed has no design.variant. These tests check that it still loads, looks the same, and that a saved layout comes back unchanged. */

const docWith = (variant?: string): PortfolioDoc => {
  const base = docFromPreset("blank", false);
  const projects = createBlock("projects", "Projects", { items: [{ title: "One", summary: "", role: "", methods: [], outcome: "", image: null, url: "", repoUrl: "" }] });
  const contact = createBlock("contact", "Contact", { message: "Hi", showEmail: true });
  return { ...base, blocks: [projects, contact].map((b) => (variant ? { ...b, design: { ...DEFAULT_DESIGN, variant: b.type === "projects" ? "projects.featured" : "contact.split" } } : b)) };
};

describe("design.variant in the saved document", () => {
  it("survives save, load and save again, with nothing else changed", () => {
    const doc = docWith("x");
    const saved = JSON.stringify(doc);
    const loaded = parseDoc(JSON.parse(saved));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.doc.blocks.map((b) => b.design?.variant)).toEqual(["projects.featured", "contact.split"]);
    expect(JSON.stringify(loaded.doc)).toBe(saved);
    const again = parseDoc(JSON.parse(JSON.stringify(loaded.doc)));
    expect(again.ok && again.doc).toEqual(loaded.doc);
  });

  it("is absent, not empty, in a document that never had one", () => {
    const doc = docWith();
    const loaded = parseDoc(JSON.parse(JSON.stringify(doc)));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    for (const b of loaded.doc.blocks) expect(b.design?.variant).toBeUndefined();
    expect(JSON.stringify(loaded.doc)).not.toContain("variant");
  });

  it("still loads every template document, and keeps them free of a variant", () => {
    for (const p of presets) {
      const doc = docFromPreset(p.id, true);
      const loaded = parseDoc(JSON.parse(JSON.stringify(doc)));
      expect(loaded.ok, p.id).toBe(true);
      expect(portfolioDoc.safeParse(doc).success, p.id).toBe(true);
      for (const b of doc.blocks) expect(b.design?.variant, p.id).toBeUndefined();
    }
  });

  it("refuses a malformed id and accepts a well-formed one", () => {
    for (const bad of ["", "Projects.Featured", "projects", "projects.", ".featured", "projects.featured ", "projects/featured", "a.b.c", "__proto__", "x".repeat(61), "projects.featured\n", 5, null, {}]) {
      expect(blockDesign.safeParse({ variant: bad }).success, String(bad)).toBe(false);
    }
    for (const good of ["projects.featured", "contact.minimal-cta", "hero.split"]) expect(blockDesign.safeParse({ variant: good }).success, good).toBe(true);
    expect(blockDesign.safeParse({}).success).toBe(true);
    expect(blockDesign.parse({}).variant).toBeUndefined();
  });

  it("does not let a document with a bad id load half-way: the whole document is refused", () => {
    const doc = docWith("x");
    (doc.blocks[0].design as { variant?: string }).variant = "NOT VALID";
    expect(parseDoc(JSON.parse(JSON.stringify(doc))).ok).toBe(false);
  });
});

describe("the design helpers know about the layout", () => {
  it("treats a layout as a design difference, and no layout as the default design", () => {
    const plain = { design: undefined };
    const featured = { design: { ...DEFAULT_DESIGN, variant: "projects.featured" } };
    expect(sameDesign(plain, featured)).toBe(false);
    expect(sameDesign(featured, featured)).toBe(true);
    expect(sameDesign(featured, { design: { ...DEFAULT_DESIGN, variant: "projects.alternating" } })).toBe(false);
    expect(sameDesign(plain, { design: DEFAULT_DESIGN })).toBe(true);
    expect(designOf(featured).variant).toBe("projects.featured");
    expect(designOf(plain).variant).toBeUndefined();
  });

  it("adds no rendering attribute for a layout by itself, so the section wrapper is the only place it shows", () => {
    expect(designAttrs({ design: { ...DEFAULT_DESIGN, variant: "projects.featured" } })).toEqual({});
  });

  it("resolves the layout in the agreed order: design.variant, then the legacy layout, then the default", () => {
    expect(resolveVariantId({ section: "projects", variantField: "projects.alternating" })).toBe("projects.alternating");
    expect(resolveVariantId({ section: "projects", variantField: "contact.split" })).toBe("projects.card-grid");
    expect(resolveVariantId({ section: "projects", variantField: "projects.nope" })).toBe("projects.card-grid");
    expect(resolveVariantId({ section: "projects" })).toBe("projects.card-grid");
    expect(resolveVariantId({ section: "contact", variantField: "contact.banner" })).toBe("contact.banner");
    expect(resolveVariantId({ section: "contact", variantField: 7 })).toBe("contact.minimal-cta");
    // Hero still uses its own saved layout; design.variant wins only when it names a hero variant.
    expect(resolveVariantId({ section: "hero", dataLayout: "center" })).toBe("hero.centered");
    expect(resolveVariantId({ section: "hero", variantField: "hero.split", dataLayout: "center" })).toBe("hero.split");
    expect(resolveVariantId({ section: "nope", variantField: "projects.featured" })).toBeNull();
    expect(resolveVariantId({ section: "about", variantField: "projects.featured" })).toBe("about.prose");
  });
});
