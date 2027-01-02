import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/doc";
import { accentIds, themeIds, type PortfolioDoc } from "@/lib/schema";
import { withLayout } from "@/lib/skills/design-apply";
import { foundation, MOTIONS } from "@/lib/skills/config";
import { planDesign } from "@/lib/skills/director";
import { DIRECTIONS } from "@/lib/skills/config";
import {
  checkContentOverflow, checkContentUnchanged, checkContrast, checkDesignConsistency, checkLayoutCompatibility, checkPinnedLayouts, checkTypography,
} from "@/lib/quality/checks";
import { checkMotionCss, checkPerformanceCss, checkResponsiveCss, parseCss } from "@/lib/quality/css";
import { QUALITY_CHECKS } from "@/lib/quality/registry";
import { directionTokens } from "@/lib/skills/generated/tokens.generated";
import { ROOT } from "../scripts/lib/skills-build.mjs";
import { richDoc } from "./helpers/rich-doc";
/**
 * A quality skill may claim a check only when the check exists and can fail. This file maps every code check named in
 * a skill's metadata to a real function, proves each function reports a violation, and runs the stylesheet checks on the
 * real stylesheet.
 */
const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
const qualityIds = readdirSync(path.join(ROOT, "skills/quality"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
interface Check { id: string; kind: "code" | "manual"; ref?: string; procedure?: string; verified?: string; says: string }
const metadata = qualityIds.map((id) => ({ id, checks: (JSON.parse(readFileSync(path.join(ROOT, `skills/quality/${id}/metadata.json`), "utf8")) as { checks: Check[] }).checks }));
describe("quality skills only claim checks that exist", () => {
  it("has ten quality skills, each with at least one check", () => {
    expect(metadata).toHaveLength(10);
    for (const m of metadata) expect(m.checks.length, m.id).toBeGreaterThan(0);
  });
  it("maps every code check to an exported function", () => {
    const refs = metadata.flatMap((m) => m.checks.filter((c) => c.kind === "code").map((c) => c.ref!));
    expect(refs.length).toBeGreaterThanOrEqual(10);
    for (const ref of refs) expect(typeof (QUALITY_CHECKS as Record<string, unknown>)[ref], ref).toBe("function");
  });
  it("names the verification of every manual check", () => {
    for (const m of metadata) for (const c of m.checks.filter((x) => x.kind === "manual")) {
      expect(c.procedure!.length, `${m.id}/${c.id}`).toBeGreaterThan(30);
      expect(c.verified!.length, `${m.id}/${c.id}`).toBeGreaterThan(3);
    }
  });
});
describe("each check can fail", () => {
  const doc = richDoc();
  it("content-unchanged reports a changed word, a removed section and a reorder", () => {
    expect(checkContentUnchanged(doc, doc)).toEqual([]);
    expect(checkContentUnchanged(doc, { ...doc, blocks: doc.blocks.map((b, i) => (i === 1 ? { ...b, title: "Changed" } : b)) })).toHaveLength(1);
    expect(checkContentUnchanged(doc, { ...doc, blocks: doc.blocks.slice(1) })).toHaveLength(1);
    expect(checkContentUnchanged(doc, { ...doc, blocks: [...doc.blocks].reverse() })).toHaveLength(1);
    expect(checkContentUnchanged(doc, { ...doc, profile: { ...doc.profile, bio: "x" } })).toHaveLength(1);
  });
  it("one-direction reports an incompatible theme, strong bands side by side and too many bands", () => {
    const planned = planDesign(doc, { choice: { direction: "brutalist" } }).doc;
    expect(checkDesignConsistency(planned)).toEqual([]);
    expect(checkDesignConsistency({ ...planned, theme: { ...planned.theme, id: "showcase" } }).map((f) => f.message).join()).toContain("not drawn with");
    const strong = (n: number) => ({ ...doc, blocks: doc.blocks.map((b, i) => (i > 0 && i <= n ? { ...b, design: { ...(b.design ?? {}), background: "accent" } } : b)) } as PortfolioDoc);
    expect(checkDesignConsistency(strong(2)).some((f) => f.message.includes("side by side"))).toBe(true);
    expect(checkDesignConsistency(strong(3)).some((f) => f.message.includes("strong bands"))).toBe(true);
    expect(checkDesignConsistency({ ...doc, theme: { ...doc.theme, direction: "nope" } })[0].severity).toBe("warning");
  });
  it("layout-fits-content reports a layout the content cannot fill and one that is not registered", () => {
    const b = doc.blocks.find((x) => x.type === "about")!;
    const one = { ...doc, blocks: doc.blocks.map((x) => (x === b ? { ...x, data: { body: "One paragraph only." }, design: withLayout(x, "about.lead") } : x)) };
    expect(checkLayoutCompatibility(one).map((f) => f.message).join()).toContain("does not suit");
    const wrong = { ...doc, blocks: doc.blocks.map((x) => (x === b ? { ...x, design: { variant: "projects.featured" } as never } : x)) };
    expect(checkLayoutCompatibility(wrong).map((f) => f.message).join()).toContain("not registered");
  });
  it("theme-contrast passes every theme, mode, accent and background, and fails when the minimum is raised", () => {
    const bands = richDoc().blocks.map((b, i) => ({ ...b, design: { background: (["plain", "tint", "accent", "contrast"] as const)[i % 4] } as never }));
    for (const id of themeIds) for (const mode of ["light", "dark"] as const) for (const accent of accentIds) {
      expect(checkContrast({ ...doc, blocks: bands, theme: { id, mode, accent } }), `${id}/${mode}/${accent}`).toEqual([]);
    }
    expect(checkContrast(doc, 21).length).toBeGreaterThan(0);
  });
  it("keeps every direction's contrast unchanged, because directions set no colour", () => {
    for (const d of DIRECTIONS) for (const k of Object.keys(directionTokens[d.id].tokens)) expect(k, d.id).not.toMatch(/color|bg|fg|accent|muted/);
  });
  it("font-system passes every theme and direction, and fails when the limits are tightened", () => {
    for (const d of DIRECTIONS) for (const id of themeIds) expect(checkTypography({ ...doc, theme: { ...doc.theme, id, direction: d.id } }), `${d.id}/${id}`).toEqual([]);
    expect(checkTypography({ ...doc, theme: { ...doc.theme, id: "editorial" } }, { maxFamilies: 1 }).length).toBeGreaterThan(0);
    expect(checkTypography(doc, { h1Rem: [9, 10] }).length).toBeGreaterThan(0);
  });
  it("long-words reports an unbroken word over 30 characters and a list over its limit, and leaves URLs alone", () => {
    expect(checkContentOverflow(doc)).toEqual([]);
    const long = "a".repeat(44);
    const bad = { ...doc, blocks: [...doc.blocks, createBlock("about", long, { body: `hello ${long}` })] };
    expect(checkContentOverflow(bad).length).toBe(2);
    const url = { ...doc, blocks: [createBlock("links", "Links", { items: [{ label: "x", url: `https://example.com/${long}` }] })] };
    expect(checkContentOverflow(url)).toEqual([]);
    const items = Array.from({ length: 30 }, (_, i) => ({ title: `p${i}` }));
    expect(checkContentOverflow({ ...doc, blocks: [createBlock("projects", "P", { items })] }).map((f) => f.message).join()).toContain("limit");
  });
  it("pins-kept reports a changed pinned layout and allows one the person asked for", () => {
    const b = doc.blocks.find((x) => x.type === "projects")!;
    const pinned = { ...doc, blocks: doc.blocks.map((x) => (x === b ? { ...x, design: withLayout(x, "projects.featured") } : x)) };
    expect(checkPinnedLayouts(pinned, pinned)).toEqual([]);
    const moved = { ...pinned, blocks: pinned.blocks.map((x) => (x.id === b.id ? { ...x, design: withLayout(x, "projects.alternating") } : x)) };
    expect(checkPinnedLayouts(pinned, moved)).toHaveLength(1);
    expect(checkPinnedLayouts(pinned, moved, [{ blockId: b.id }])).toEqual([]);
    const auto = { ...pinned, blocks: pinned.blocks.map((x) => (x.id === b.id ? { ...x, design: withLayout(x, "projects.featured", { auto: true }) } : x)) };
    expect(checkPinnedLayouts(auto, moved)).toEqual([]);
  });
});
describe("stylesheet checks", () => {
  it("parses nested at-rules and keyframes", () => {
    const rules = parseCss("@media (a) { @supports (b) { .x { color: red; } } } @keyframes k { from { opacity: 0; } to { opacity: 1; } }");
    expect(rules).toHaveLength(2);
    expect(rules[0].children[0].children[0]).toMatchObject({ prelude: ".x", context: ["@media (a)", "@supports (b)"], declarations: [{ property: "color", value: "red" }] });
    expect(rules[1].children).toHaveLength(2);
  });
  it("reduced-motion: passes the real stylesheet and covers every motion preset", () => {
    expect(checkMotionCss(css)).toEqual([]);
    for (const m of MOTIONS) expect(css, m.id).toContain(`[data-motion="${m.id}"]`);
  });
  it("reduced-motion: fails an unguarded animation, a loop and a missing preset", () => {
    const bad = checkMotionCss('.pf[data-motion="fade"] .pf-section { animation: a 1s both; } @media (prefers-reduced-motion: no-preference) { .pf[data-motion="rise"] .x { animation: a 1s infinite; } }').map((f) => f.message).join("|");
    expect(bad).toContain("outside a prefers-reduced-motion");
    expect(bad).toContain("loops forever");
    expect(bad).toContain('"stagger" has no rules');
  });
  it("cheap-effects: passes the real stylesheet and fails will-change, a layout property and a costly transition", () => {
    expect(checkPerformanceCss(css)).toEqual([]);
    const bad = checkPerformanceCss('.pf[data-motion="fade"] .a { animation: grow 1s; will-change: transform; transition: width .2s; } @keyframes grow { from { width: 0; } }').map((f) => f.message).join("|");
    expect(bad).toContain("will-change");
    expect(bad).toContain("width, which is not opacity or transform");
    expect(bad).toContain("transitions width");
  });
  it("container-queries: passes the real stylesheet and fails a viewport width query and an unknown container width", () => {
    expect(checkResponsiveCss(css)).toEqual([]);
    const bad = checkResponsiveCss("@media (min-width: 40rem) { .a { color: red; } } @container (min-width: 37rem) { .b { color: red; } } @media (prefers-reduced-motion: reduce) { .c { color: red; } }").map((f) => f.message);
    expect(bad).toHaveLength(2);
    expect(bad.join()).toContain("viewport width");
    expect(bad.join()).toContain("not a grid breakpoint");
  });
  it("spacing foundation equals the stylesheet", () => {
    const { scale } = foundation<{ scale: Record<string, number> }>("spacing");
    expect(css).toContain(`.pf-section[data-space="compact"] { --pf-s: ${scale.compact}; }`);
    expect(css).toContain(`.pf-section[data-space="roomy"] { --pf-s: ${scale.roomy}; }`);
    expect(scale.regular).toBe(1);
  });
  it("grid foundation card widths equal the stylesheet", () => {
    const g = foundation<{ cardMinRem: Record<string, number> }>("grid").cardMinRem;
    expect(css).toContain(`.pf-section[data-cards="small"] { --pf-card-min: ${g.small}rem; }`);
    expect(css).toContain(`.pf-section[data-cards="large"] { --pf-card-min: ${g.large}rem; }`);
  });
});
