import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getBlockDefinition } from "@/blocks/definitions";
import { PortfolioRenderer } from "@/components/portfolio/portfolio-renderer";
import { VARIANT_COMPONENTS, displayUrl, splitFeatured } from "@/components/portfolio/variants";
import { contrast, mix } from "@/lib/color";
import { createBlock } from "@/lib/doc";
import { accentIds, designBackgrounds, profileSchema, themeIds, type PortfolioDoc, type ThemeSettings } from "@/lib/schema";
import { catalog } from "@/lib/skills/generated/catalog.generated";
import { bandPalette, themeStyle } from "@/lib/themes";
import { ROOT } from "../scripts/lib/skills-build.mjs";
import { goldenDocs } from "./helpers/golden-docs";

type Sample = { section: string; data: { items?: Record<string, unknown>[]; message?: string; showEmail?: boolean }; profile?: Record<string, unknown> };
const sample = (skill: string): Sample => JSON.parse(readFileSync(path.join(ROOT, `skills/sections/${skill}/examples/sample-data.json`), "utf8"));
const golden: Record<string, string> = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/golden/default-sections.json"), "utf8"));

const THEME = { id: "minimal", mode: "light", accent: "blue" } as ThemeSettings;
const mask = (s: string) => s.replace(/s-[A-Za-z0-9_-]{6,}/g, "s-ID").replace(/h-[A-Za-z0-9_-]{6,}/g, "h-ID");
const html = (doc: PortfolioDoc) => renderToStaticMarkup(createElement(PortfolioRenderer, { doc: { ...doc, theme: THEME } }));
/** For comparing with the recorded markup, whose random block ids were masked the same way. */
const masked = (doc: PortfolioDoc) => mask(html(doc));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const count = (text: string, part: string) => text.split(part).length - 1;

const PROJECTS = ["projects.card-grid", "projects.featured", "projects.alternating"];
const CONTACTS = ["contact.minimal-cta", "contact.split", "contact.banner"];
const DEFAULT_OF: Record<string, string> = { projects: "projects.card-grid", contact: "contact.minimal-cta" };

const base = goldenDocs().projectsNone;
const withVariant = (doc: PortfolioDoc, variant: unknown): PortfolioDoc => ({ ...doc, blocks: doc.blocks.map((b) => ({ ...b, design: variant === undefined ? b.design : { ...(b.design ?? {}), variant } as never })) });
const projectsDoc = (items: Record<string, unknown>[], variant?: string) => withVariant({ ...base, blocks: [createBlock("projects", "Projects", { items })] }, variant);
const contactDoc = (data: Record<string, unknown>, profile: Record<string, unknown> = {}, variant?: string) =>
  withVariant({ ...base, profile: { ...base.profile, name: "Aarav Mehta", ...profile } as never, blocks: [createBlock("contact", "Contact", data)] }, variant);
/** n projects made from the sample ones, each with its own title. */
const manyProjects = (n: number) => Array.from({ length: n }, (_, i) => ({ ...sample("projects").data.items![i % 5], title: `${sample("projects").data.items![i % 5].title} (${i + 1})` }));

describe("the default layouts are exactly the markup projects and contact had before layouts existed", () => {
  for (const [name, doc] of Object.entries(goldenDocs())) {
    const section = name.startsWith("projects") ? "projects" : "contact";
    it(`${name}: no variant`, () => expect(masked(doc)).toBe(golden[name]));
    it(`${name}: the default variant named explicitly`, () => expect(masked(withVariant(doc, DEFAULT_OF[section]))).toBe(golden[name]));
  }

  it("ignores a variant that is malformed, unregistered, or meant for another section", () => {
    const values = ["projects.nope", "contact.split", "hero.split", "__proto__", "constructor", "", 42, null, {}, "PROJECTS.FEATURED", `projects.${"a".repeat(200)}`];
    for (const v of values) {
      expect(masked(withVariant(goldenDocs().projectsFour, v)), `projects ${String(v).slice(0, 20)}`).toBe(golden.projectsFour);
      expect(masked(withVariant(goldenDocs().contactFull, v === "contact.split" ? "projects.featured" : v)), `contact ${String(v).slice(0, 20)}`).toBe(golden.contactFull);
    }
  });
});

describe("every layout is registered, and each one is a different structure", () => {
  it("has a renderer for exactly the variants in the catalog", () => {
    for (const section of ["projects", "contact"]) {
      const ids = catalog.find((s) => s.sections.includes(section))!.variants.map((v) => v.id).sort();
      expect(Object.keys(VARIANT_COMPONENTS[section]).sort(), section).toEqual(ids);
    }
  });

  it("gives the three projects layouts different markup, and the three contact layouts too", () => {
    const items = sample("projects").data.items!;
    const p = PROJECTS.map((v) => html(projectsDoc(items, v)));
    expect(new Set(p).size).toBe(3);
    expect(p[0]).toContain('class="pf-grid"');
    expect(p[1]).toContain("pfv-feature");
    expect(p[2]).toContain("pfv-rows");
    for (const [i, others] of [[0, ["pfv-feature", "pfv-rows"]], [1, ["pf-grid", "pfv-rows"]], [2, ["pf-grid", "pfv-feature"]]] as const) for (const o of others) expect(p[i], `${PROJECTS[i]} has ${o}`).not.toContain(o);
    const s = sample("contact");
    const c = CONTACTS.map((v) => html(contactDoc(s.data, s.profile, v)));
    expect(new Set(c).size).toBe(3);
    expect(c[1]).toContain("pfv-split");
    expect(c[2]).toContain("pfv-banner");
    expect(c[0]).not.toMatch(/pfv-(split|banner)/);
  });

  it("marks a layout that is not the default with data-variant, and the default with nothing", () => {
    const items = sample("projects").data.items!;
    for (const v of PROJECTS) expect(html(projectsDoc(items, v)).includes(`data-variant="${v}"`), v).toBe(v !== DEFAULT_OF.projects);
    const s = sample("contact");
    for (const v of CONTACTS) expect(html(contactDoc(s.data, s.profile, v)).includes(`data-variant="${v}"`), v).toBe(v !== DEFAULT_OF.contact);
  });
});

describe("projects layouts with real content", () => {
  const items = sample("projects").data.items!;
  const withUrl = items.filter((p) => p.url).length;
  const withRepo = items.filter((p) => p.repoUrl).length;
  const withImage = items.filter((p) => p.image).length;

  for (const v of PROJECTS) {
    it(`${v}: shows every project in the person's order, in full, with no empty links`, () => {
      const out = html(projectsDoc(items, v));
      expect(count(out, "<h2"), "one section heading").toBe(1);
      let at = -1;
      for (const p of items) {
        const i = out.indexOf(esc(p.title as string));
        expect(i, `${p.title}`).toBeGreaterThan(at);
        at = i;
        // Long text is wrapped by the stylesheet, never cut by the markup.
        if (p.summary) expect(out, "full summary").toContain(esc(p.summary as string));
        if (p.outcome) expect(out).toContain(esc(p.outcome as string));
        for (const m of (p.methods as string[]) ?? []) expect(out).toContain(esc(m));
      }
      expect(out).not.toMatch(/href=""/);
      expect(out).not.toMatch(/<a\b[^>]*>\s*<\/a>/);
      expect(out, "no text is cut short").not.toMatch(/>[^<]*\.\.\.[^<]*</);
      expect(count(out, "<img"), "an image only where the project has one").toBe(withImage);
      expect(count(out, 'alt=""'), "images are decorative, the title names the project").toBe(withImage);
      expect(count(out, "<h3"), "one heading per project").toBe(items.length);
      expect(count(out, "<article"), "one article per project").toBe(items.length);
    });

    it(`${v}: draws a button only for a link the project has`, () => {
      const out = html(projectsDoc(items, v));
      const live = v === DEFAULT_OF.projects ? ">Live<" : ">View live<";
      const source = v === DEFAULT_OF.projects ? ">Source<" : ">View source<";
      expect(count(out, live)).toBe(withUrl);
      expect(count(out, source)).toBe(withRepo);
      for (const p of items) {
        if (p.url) expect(out).toContain(`href="${p.url}"`);
        else expect(out).not.toContain(`>${esc(p.title as string)}</a>`);
      }
      expect(out).not.toContain("Featured");
      expect(out).not.toMatch(/>\s*#?\d+\s*</);
    });

    for (const n of [0, 1, 2, 3, 7, 24]) {
      it(`${v}: ${n} project${n === 1 ? "" : "s"}`, () => {
        const list = manyProjects(n);
        const out = html(projectsDoc(list, v));
        expect(count(out, "<article")).toBe(n);
        expect(count(out, "<h2")).toBe(1);
        if (n === 0) expect(out).toContain("No projects yet.");
        else expect(out).not.toContain("No projects yet.");
        let at = -1;
        for (const p of list) {
          const i = out.indexOf(esc(p.title as string));
          expect(i).toBeGreaterThan(at);
          at = i;
        }
        if (v === "projects.featured" && n > 0) {
          expect(count(out, 'class="pf-card pfv-feature')).toBe(1);
          expect(count(out, "pfv-compact-card")).toBe(n - 1);
          if (n > 1) expect(out.indexOf(esc(list[0].title as string)), "the first project is the featured one").toBeLessThan(out.indexOf("pfv-compact"));
        }
        if (v === "projects.alternating") expect(count(out, '<article class="pfv-row')).toBe(n);
      });
    }
  }

  it("projects.featured puts the first project large and leaves the others in the order given", () => {
    const out = html(projectsDoc(items, "projects.featured"));
    const feature = out.slice(out.indexOf("pfv-feature"), out.indexOf("pfv-compact"));
    expect(feature).toContain(esc(items[0].title as string));
    for (const p of items.slice(1)) expect(feature).not.toContain(esc(p.title as string));
    expect(count(out, 'class="pf-btn"'), "one primary button, on the featured project").toBe(1);
  });

  it("projects.alternating swaps sides only between rows that have an image, and marks imageless rows", () => {
    const out = html(projectsDoc(items, "projects.alternating"));
    const rows = out.split('<article class="pfv-row').slice(1);
    expect(rows).toHaveLength(items.length);
    const flipped = rows.map((r) => r.startsWith(" has-media is-flipped"));
    const media = rows.map((r) => r.startsWith(" has-media"));
    expect(media).toEqual(items.map((p) => Boolean(p.image)));
    // Rows with an image, in order: not flipped, flipped, not flipped.
    expect(flipped.filter(Boolean)).toHaveLength(Math.floor(withImage / 2));
    expect(rows.filter((r) => !r.startsWith(" has-media")).every((r) => r.startsWith('"'))).toBe(true);
  });

  it("gives each link button the project's name, so several 'View live' buttons can be told apart", () => {
    const out = html(projectsDoc(items, "projects.featured"));
    expect(out).toContain(`aria-label="View live: ${esc(items[0].title as string)}"`);
    // A very long title is shortened in the label only, never in the heading.
    const long = items.find((p) => (p.title as string).length > 90)!;
    expect(out).toContain(`<h3 class="pf-h3 pfv-title">${esc(long.title as string)}</h3>`);
  });
});

describe("contact layouts with real content", () => {
  const s = sample("contact");
  const profile = s.profile!;
  const links = profile.links as { label: string; url: string }[];

  for (const v of CONTACTS) {
    it(`${v}: shows the message, the email and every link, with no form`, () => {
      const out = html(contactDoc(s.data, profile, v));
      expect(count(out, "<h2")).toBe(1);
      expect(out).toContain(esc(s.data.message!));
      expect(out).toContain('href="mailto:aarav@example.com"');
      for (const l of links) expect(out).toContain(`href="${l.url}"`);
      expect(out).not.toMatch(/<(form|input|textarea|select|button)\b/);
      expect(out).not.toMatch(/href=""/);
      expect(out).not.toMatch(/<a\b[^>]*>\s*<\/a>/);
      for (const l of links.filter((x) => x.url.startsWith("https://"))) expect(out).toMatch(new RegExp(`href="${l.url.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}"[^>]*rel="noopener noreferrer nofollow"`));
    });

    it(`${v}: never shows the email when the person turned it off`, () => {
      const out = html(contactDoc({ ...s.data, showEmail: false }, profile, v));
      expect(out).not.toContain("aarav@example.com");
      expect(out).not.toContain("mailto:");
      for (const l of links) expect(out).toContain(`href="${l.url}"`);
    });

    it(`${v}: leaves out a link with no address and a missing profile email`, () => {
      const out = html(contactDoc(s.data, { ...profile, email: "", links: [{ label: "Empty", url: "" }, links[0]] }, v));
      expect(out).not.toContain("mailto:");
      expect(out).not.toContain(">Empty<");
      expect(out).toContain(`href="${links[0].url}"`);
    });

    it(`${v}: wraps a very long message and address in full`, () => {
      const message = `${"A long message without any break ".repeat(20)}${"x".repeat(150)}`;
      const url = `https://example.com/${"segment/".repeat(25)}end`;
      const out = html(contactDoc({ message, showEmail: true }, { ...profile, links: [{ label: "Long", url }] }, v));
      expect(out).toContain(message);
      expect(out).toContain(`href="${url}"`);
      expect(out).not.toContain("...");
    });
  }

  it("contact.split lists email, location and each link as a labelled row", () => {
    const out = html(contactDoc(s.data, profile, "contact.split"));
    expect(out).toContain('aria-label="Ways to get in touch"');
    expect(count(out, "<li>")).toBe(2 + links.length);
    expect(out).toContain(">Based in<");
    expect(out).toContain(">Pune, India<");
    expect(out).toContain(">Email<");
    for (const l of links) expect(out).toContain(`>${l.label}<`);
    expect(out).toContain(">github.com/example<");
    expect(out).toContain(">aarav.example.com/about<");
  });

  it("contact.split shows a location only when the profile has one, and never invents one", () => {
    const out = html(contactDoc(s.data, { ...profile, location: "" }, "contact.split"));
    expect(out).not.toContain("Based in");
    expect(count(out, "<li>")).toBe(1 + links.length);
    expect(html(contactDoc(s.data, profile, "contact.banner"))).not.toContain("Pune");
    expect(html(contactDoc(s.data, profile, "contact.minimal-cta"))).not.toContain("Pune");
  });

  it("contact.split uses one column when there is a message but no details, or details but no message", () => {
    const onlyMessage = html(contactDoc({ message: "Hello there.", showEmail: false }, { ...profile, links: [], location: "" }, "contact.split"));
    expect(onlyMessage).toContain("pfv-split is-single");
    expect(onlyMessage).not.toContain("<ul");
    const onlyDetails = html(contactDoc({ message: "", showEmail: true }, profile, "contact.split"));
    expect(onlyDetails).toContain("pfv-split is-single");
    expect(onlyDetails).not.toContain("pfv-split-message");
    expect(onlyDetails).toContain("<ul");
  });

  it("shows nothing but the heading when there is nothing to show", () => {
    for (const v of CONTACTS) {
      const out = html(contactDoc({ message: "", showEmail: false }, { ...profile, links: [], location: "", email: "" }, v));
      expect(out, v).toContain(">Contact</h2>");
      const main = out.slice(out.indexOf("<main>"), out.indexOf("</main>"));
      expect(main, v).not.toMatch(/<(a|ul|li)\b/);
      expect(out, v).not.toContain("mailto:");
    }
  });

  it("contact.banner shows email as the main action and the links as secondary buttons", () => {
    const out = html(contactDoc(s.data, profile, "contact.banner"));
    expect(out).toContain('class="pf-btn"');
    expect(count(out, 'class="pf-btn-ghost"')).toBe(links.length);
    expect(out).not.toContain("<ul");
  });
});

describe("helpers", () => {
  it("splitFeatured features the first project, never reorders, and ignores a selection that is not an item", () => {
    const list = ["a", "b", "c", "d"];
    const copy = [...list];
    expect(splitFeatured(list)).toEqual({ featured: "a", rest: ["b", "c", "d"] });
    expect(list).toEqual(copy);
    expect(splitFeatured(list, 2)).toEqual({ featured: "c", rest: ["a", "b", "d"] });
    for (const bad of [-1, 4, 1.5, NaN, Infinity, null, undefined, "1" as unknown as number]) expect(splitFeatured(list, bad).featured, String(bad)).toBe("a");
    expect(splitFeatured(["only"])).toEqual({ featured: "only", rest: [] });
  });

  it("displayUrl shows an address the way a person reads it", () => {
    expect(displayUrl("https://www.github.com/example/")).toBe("github.com/example");
    expect(displayUrl("https://aarav.example.com/about")).toBe("aarav.example.com/about");
    expect(displayUrl("https://example.com")).toBe("example.com");
    expect(displayUrl("mailto:a@example.com?subject=Hi")).toBe("a@example.com");
    expect(displayUrl("not a url")).toBe("not a url");
  });
});

describe("the sample data is real data", () => {
  it("projects: passes the block's own schema without losing a field", () => {
    const data = sample("projects").data;
    const parsed = getBlockDefinition("projects")!.schema.safeParse(data);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data).toEqual(data);
  });

  it("contact: passes the block's and the profile's own schema", () => {
    const { data, profile } = sample("contact");
    const parsed = getBlockDefinition("contact")!.schema.safeParse(data);
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data).toEqual(data);
    expect(profileSchema.safeParse({ ...goldenDocs().contactFull.profile, ...profile }).success).toBe(true);
  });

  it("covers the awkward cases the layouts must handle", () => {
    const items = sample("projects").data.items!;
    expect(items.some((p) => !p.image)).toBe(true);
    expect(items.some((p) => p.image)).toBe(true);
    expect(items.some((p) => !p.url && !p.repoUrl)).toBe(true);
    expect(items.some((p) => (p.title as string).length > 90)).toBe(true);
    expect(items.some((p) => (p.summary as string).includes("\n"))).toBe(true);
    expect(items.some((p) => !p.summary)).toBe(true);
  });
});

describe("the contact banner is readable in every theme, mode, accent and background", () => {
  const failures: string[] = [];
  let checked = 0;
  for (const id of themeIds) for (const mode of ["light", "dark"] as const) for (const accent of accentIds) for (const bg of designBackgrounds) {
    const settings = { id, mode, accent } as ThemeSettings;
    const vars = { ...(themeStyle(settings) as Record<string, string>), ...(bandPalette(settings, bg) ?? {}) };
    const [a, a2, fg] = [vars["--pf-accent"], vars["--pf-accent-2"], vars["--pf-accent-fg"]];
    const name = `${id}/${mode}/${accent}/${bg}`;
    const need = (what: string, x: string, y: string) => { checked++; const r = contrast(x, y); if (r < 4.5) failures.push(`${name}: ${what} ${r.toFixed(2)}`); };
    // The banner is a gradient from accent to accent-2 with accent-fg text and buttons; the inverted button is accent text on accent-fg.
    need("text on accent", fg, a);
    need("text on accent-2", fg, a2);
    need("text on the middle of the gradient", fg, mix(a, a2, 0.5));
    need("inverted button text", a, fg);
  }
  it("keeps 4.5:1 for the text and the inverted button across the whole gradient", () => {
    expect(checked).toBe(themeIds.length * 2 * accentIds.length * designBackgrounds.length * 4);
    expect(failures).toEqual([]);
  });
});
