import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getBlockDefinition } from "@/blocks/definitions";
import { PortfolioRenderer } from "@/components/portfolio/portfolio-renderer";
import { VARIANT_COMPONENTS } from "@/components/portfolio/variants";
import { contrast, mix } from "@/lib/color";
import { accentIds, themeIds, type PortfolioDoc, type ThemeSettings } from "@/lib/schema";
import { themeStyle } from "@/lib/themes";
import { catalog } from "@/lib/skills/generated/catalog.generated";
import { ROOT } from "../scripts/lib/skills-build.mjs";
import { GOLDEN_SECTIONS, goldenDocsAll, readSample } from "./helpers/golden-docs-all";

/**
 * The layouts of every section except projects and contact (tests/skills-variants.test.ts covers those two).
 * The default layout of each section is compared with markup recorded before layouts existed. Every layout is then
 * checked to show all of the section's content, and to differ structurally from the others.
 */
const golden: Record<string, string> = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/golden/default-sections-all.json"), "utf8"));
const THEME = { id: "minimal", mode: "light", accent: "blue" } as ThemeSettings;
const html = (doc: PortfolioDoc) => renderToStaticMarkup(createElement(PortfolioRenderer, { doc: { ...doc, theme: THEME } }));
const masked = (doc: PortfolioDoc) => html(doc).replace(/s-[A-Za-z0-9_-]{6,}/g, "s-ID").replace(/h-[A-Za-z0-9_-]{6,}/g, "h-ID");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const count = (text: string, part: string) => text.split(part).length - 1;

const DOCS = goldenDocsAll();
const withVariant = (doc: PortfolioDoc, variant: unknown): PortfolioDoc => ({ ...doc, blocks: doc.blocks.map((b) => ({ ...b, design: { ...(b.design ?? {}), variant } as never })) });
const withData = (doc: PortfolioDoc, data: Record<string, unknown>): PortfolioDoc => ({ ...doc, blocks: doc.blocks.map((b) => ({ ...b, data })) });
const sections = GOLDEN_SECTIONS.map(({ type, folder }) => {
  const skill = catalog.find((s) => s.category === "section" && s.sections.includes(type))!;
  return { type, folder, skill, ids: skill.variants.map((v) => v.id), fallback: skill.fallbackVariant as string };
});

/** What each layout draws that the others do not, so a test can tell they are really different structures. */
const MARKER: Record<string, string> = {
  "hero.split": "@3xl:grid-cols-[1fr_auto]", "hero.centered": "text-center", "hero.statement": "pfv-statement",
  "about.prose": "max-w-3xl text-[1.05rem]", "about.aside": "pfv-aside-body", "about.lead": "pfv-lead",
  "text.prose": 'class="max-w-3xl"', "text.columns": "pfv-columns", "text.callout": "pfv-callout",
  "skills.groups": "grid gap-5", "skills.rows": "pfv-skill-rows", "skills.cards": "pfv-skill-cards",
  "case-study.split": "pf-split", "case-study.narrative": 'class="pfv-case"', "case-study.columns": "pfv-case-cols",
  "experience.timeline": "border-left:2px", "experience.rows": "pfv-dated-list", "experience.cards": "pfv-entry-cards",
  "education.list": "space-y-4", "education.cards": "pfv-entry-cards", "education.timeline": "border-left:2px",
  "achievements.cards": "grid gap-3", "achievements.list": "pfv-plain-list", "achievements.grouped": "pfv-groups",
  "repos.grid": 'class="pf-grid"', "repos.list": "pfv-plain-list", "repos.by-language": "pfv-groups",
  "equipment.grid": "grid-cols-2", "equipment.list": "pfv-equip-row", "equipment.table": "pfv-table",
  "model3d.side": "@3xl:grid-cols-[2fr_1fr]", "model3d.stacked": "pfv-model-below", "model3d.strip": "pfv-spec-strip",
  "gallery.grid": "aspect-[4/3]", "gallery.masonry": "pfv-masonry", "gallery.lead": "pfv-gallery-lead",
  "document.viewer": "pf-muted mb-4", "document.card": "pfv-doc-card", "document.split": "pfv-doc-split",
  "chart.stacked": "pf-stats", "chart.side": "pfv-chart-side", "chart.strip": "pfv-kpi-strip",
  "publications.list": "space-y-6", "publications.by-year": "pfv-dated-list", "publications.cards": "pfv-entry-cards",
  "resources.grid": 'class="pf-grid"', "resources.list": "pfv-plain-list", "resources.by-audience": "pfv-groups",
  "testimonials.grid": "@3xl:grid-cols-2", "testimonials.stacked": "pfv-quotes", "testimonials.lead": "pfv-quote-lead",
  "links.grid": 'class="pf-grid"', "links.list": "pfv-plain-list", "links.buttons": "pfv-button-row",
};
/** Fields of the samples that are not shown as text: addresses, files, enums, numbers and the like. */
const NOT_TEXT = new Set(["url", "repoUrl", "ctaUrl", "ctaLabel", "file", "image", "model", "poster", "avatar", "kind", "chartType", "columns", "importedAt", "color", "layout", "email", "stars", "value", "username", "doi", "links", "unit", "source"]);
/** The text a layout must show: every string in the sample that is meant to be read, split into its paragraphs. */
function readable(value: unknown, key = ""): string[] {
  if (typeof value === "string") return NOT_TEXT.has(key) || !value ? [] : value.split(/\n{2,}/);
  if (Array.isArray(value)) return value.flatMap((v) => readable(v, key));
  // An uploaded file or image is not text. Its name appears only where a layout shows file names.
  if (value && typeof value === "object" && "key" in value && "mime" in value) return [];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => readable(v, k));
  return [];
}

describe("every default layout is the markup the section had before layouts existed", () => {
  for (const { type, fallback } of sections) {
    for (const name of [`${type}Sample`, `${type}Empty`]) {
      it(`${name}: no variant`, () => expect(masked(DOCS[name])).toBe(golden[name]));
      it(`${name}: the default named explicitly`, () => expect(masked(withVariant(DOCS[name], fallback))).toBe(golden[name]));
    }
  }

  it("hero: all four layout and photo combinations, named or saved in data.layout", () => {
    for (const name of ["heroSplitAvatar", "heroSplitNoAvatar", "heroCenterAvatar", "heroCenterNoAvatar"]) {
      expect(masked(DOCS[name]), name).toBe(golden[name]);
      const explicit = name.startsWith("heroSplit") ? "hero.split" : "hero.centered";
      expect(masked(withVariant(DOCS[name], explicit)), `${name} named`).toBe(golden[name]);
    }
    // design.variant wins over data.layout.
    expect(masked(withVariant(DOCS.heroCenterAvatar, "hero.split"))).toBe(golden.heroSplitAvatar);
    expect(masked(withVariant(DOCS.heroSplitNoAvatar, "hero.centered"))).toBe(golden.heroCenterNoAvatar);
  });

  it("ignores a variant that is malformed, unregistered or meant for another section", () => {
    for (const { type } of sections) {
      for (const v of [`${type}.nope`, "projects.featured", "contact.banner", "__proto__", "constructor", "", 42, null, {}, "ABOUT.PROSE", `x.${"a".repeat(200)}`]) {
        expect(masked(withVariant(DOCS[`${type}Sample`], v)), `${type} ${String(v).slice(0, 20)}`).toBe(golden[`${type}Sample`]);
      }
    }
  });
});

describe("every layout is registered, and there are three different ones for each section", () => {
  it("has a renderer for exactly the variants in the catalog", () => {
    for (const { type, ids } of sections) expect(Object.keys(VARIANT_COMPONENTS[type]).sort(), type).toEqual([...ids].sort());
  });

  for (const { type, folder, ids, fallback } of sections) {
    describe(type, () => {
      const sample = readSample(folder);
      const out = Object.fromEntries(ids.map((id) => [id, html(withVariant(DOCS[`${type}Sample`], id))]));

      it("has three layouts with three different markups, each with its own structure", () => {
        expect(ids).toHaveLength(3);
        expect(new Set(Object.values(out)).size).toBe(3);
        for (const id of ids) {
          expect(MARKER[id], `${id} has a marker`).toBeTruthy();
          expect(out[id], `${id} draws its own structure`).toContain(MARKER[id]);
        }
      });

      it("marks a layout that is not the default with data-variant, and the default with nothing", () => {
        for (const id of ids) {
          // The hero's two older layouts never carried the attribute, and keep their markup.
          const expected = id !== fallback && id !== "hero.centered";
          expect(out[id].includes(`data-variant="${id}"`), id).toBe(expected);
        }
      });

      for (const id of ids) {
        it(`${id}: shows everything the person wrote, with no empty links`, () => {
          const text = [...readable(sample.data), ...readable(type === "hero" ? { name: sample.profile?.name, headline: sample.profile?.headline, bio: sample.profile?.bio, location: sample.profile?.location } : {})];
          expect(text.length).toBeGreaterThan(0);
          for (const piece of text) expect(out[id], `${id}: "${piece.slice(0, 40)}"`).toContain(esc(piece));
          expect(out[id]).not.toMatch(/href=""/);
          expect(out[id]).not.toMatch(/<a\b[^>]*>\s*<\/a>/);
          expect(count(out[id], type === "hero" ? "<h1" : "<h2")).toBe(1);
        });

        it(`${id}: draws with no data at all, and says so when the section has entries`, () => {
          const empty = html(withVariant(DOCS[`${type}Empty`], id));
          expect(empty).not.toContain("undefined");
          expect(empty).not.toContain("NaN");
          if (type !== "hero" && type !== "text" && type !== "about") expect(empty).toContain("<h2");
        });
      }
    });
  }
});

describe("layouts that list entries cope with any number of them", () => {
  const listed = sections.filter(({ folder }) => Array.isArray(readSample(folder).data.items) || Array.isArray(readSample(folder).data.groups));
  for (const { type, folder, ids } of listed) {
    const key = Array.isArray(readSample(folder).data.items) ? "items" : "groups";
    const source = readSample(folder).data[key] as Record<string, unknown>[];
    for (const n of [0, 1, 2, 7, 24]) {
      it(`${type}: ${n} ${key}, in every layout`, () => {
        const list = Array.from({ length: n }, (_, i) => ({ ...source[i % source.length] }));
        const data = { ...readSample(folder).data, [key]: list };
        const def = getBlockDefinition(type)!;
        // Counts above the section's own limit are not saved, so only counts the schema accepts are drawn.
        if (!def.schema.safeParse(data).success) return;
        for (const id of ids) {
          const out = html(withVariant(withData(DOCS[`${type}Sample`], data), id));
          expect(count(out, "<h2"), id).toBe(1);
          if (n === 0) expect(out, id).toMatch(/No [a-z ]+ yet\./);
          else expect(out, id).not.toMatch(/No [a-z ]+ yet\./);
        }
      });
    }
  }
});

describe("the samples are real data", () => {
  it("each passes its block's own schema without losing a field", () => {
    for (const { type, folder } of sections) {
      const { data } = readSample(folder);
      const parsed = getBlockDefinition(type)!.schema.safeParse(data);
      expect(parsed.success, type).toBe(true);
      expect(parsed.success && parsed.data, type).toEqual(data);
    }
  });
});

describe("the small text the new layouts add stays readable in every theme, mode and accent", () => {
  const failures: string[] = [];
  let checked = 0;
  for (const id of themeIds) for (const mode of ["light", "dark"] as const) for (const accent of accentIds) {
    const settings = { id, mode, accent } as ThemeSettings;
    const v = themeStyle(settings) as Record<string, string>;
    const name = `${id}/${mode}/${accent}`;
    const need = (what: string, a: string, b: string, min: number) => { checked++; const r = contrast(a, b); if (r < min) failures.push(`${name}: ${what} ${r.toFixed(2)} (needs ${min})`); };
    // The description inside a link button, on the button's tint at rest. On hover it turns to the main text colour (checked below).
    need("muted text on a link button", v["--pf-muted"], mix(v["--pf-accent"], v["--pf-bg"], 0.06), 4.5);
    // The document icon is a graphic, which needs 3:1 against its soft background.
    need("document icon", v["--pf-accent"], v["--pf-soft-bg"], 3);
    // The text of a hovered link row.
    need("text on a hovered row", v["--pf-fg"], v["--pf-soft-bg"], 4.5);
  }
  it("turns muted text to the main colour when a row or button is hovered, because hover tints are darker", () => {
    const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
    for (const rule of ["a.pfv-link-row:hover .pf-muted", "a.pfv-contact-row:hover .pfv-row-label", ".pfv-link-button:hover .pfv-link-note"]) expect(css, rule).toContain(rule);
  });
  it("keeps 4.5:1 for small text and 3:1 for the icon", () => {
    expect(checked).toBe(themeIds.length * 2 * accentIds.length * 3);
    expect(failures).toEqual([]);
  });
});

describe("the hero's older layouts are still the ones its data can hold", () => {
  it("maps every value of data.layout to a layout, and every older layout to a value", () => {
    const hero = sections.find((s) => s.type === "hero")!;
    const legacy = hero.skill.variants.filter((v) => v.legacyLayout);
    expect(legacy.map((v) => v.legacyLayout).sort()).toEqual(["center", "split"]);
    expect(legacy.map((v) => v.id).sort()).toEqual(["hero.centered", "hero.split"]);
    expect(hero.skill.variants.filter((v) => !v.legacyLayout).map((v) => v.id)).toEqual(["hero.statement"]);
  });
});
