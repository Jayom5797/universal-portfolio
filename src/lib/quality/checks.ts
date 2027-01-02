import { blockDefinitions, type Field } from "@/blocks/definitions";
import { contrast, mix } from "@/lib/color";
import { designOf, isStrongBand } from "@/lib/design";
import type { Block, PortfolioDoc } from "@/lib/schema";
import { bandPalette, themeStyle } from "@/lib/themes";
import { foundation, getDirection, getMotion } from "@/lib/skills/config";
import { currentLayoutId, isLayoutOf, pinnedLayoutId } from "@/lib/skills/design-apply";
import { layoutFits } from "@/lib/skills/layout-fit";
import type { Finding } from "./types";
export type { Finding } from "./types";
/**
 * The quality checks that run on a portfolio. Each one is named in a quality skill's metadata (`checks[].ref`), and
 * tests/quality-checks.test.ts checks that every such name is an exported function, so a skill cannot claim a check that
 * does not exist. Each function is pure and returns findings; an empty list means the check passed. Checks that read the
 * stylesheet are in css.ts.
 */
const finding = (check: string, message: string, severity: Finding["severity"] = "error", blockId?: string): Finding => ({ check, severity, message, ...(blockId ? { blockId } : {}) });
const visibleBlocks = (doc: PortfolioDoc) => doc.blocks.filter((b) => b.visible);
/** Everything a design operation must not change: the words, entries, files and links, and the order and visibility of sections. */
export function contentSignature(doc: PortfolioDoc): string {
  return JSON.stringify({ presetId: doc.presetId, isDemo: doc.isDemo, profile: doc.profile, blocks: doc.blocks.map((b) => [b.id, b.type, b.visible, b.title, b.data]) });
}
/** content-unchanged: a design operation leaves the content exactly as it was. */
export function checkContentUnchanged(before: PortfolioDoc, after: PortfolioDoc): Finding[] {
  return contentSignature(before) === contentSignature(after) ? [] : [finding("content-unchanged", "The content of the portfolio changed during a design operation.")];
}
/** one-direction: a known direction the theme can carry, and a page whose bands and buttons are consistent. */
export function checkDesignConsistency(doc: PortfolioDoc): Finding[] {
  const out: Finding[] = [];
  const t = doc.theme;
  const dir = t.direction ? getDirection(t.direction) : undefined;
  if (t.direction && !dir) out.push(finding("one-direction", `The direction "${t.direction}" is not registered, so it is ignored.`, "warning"));
  if (dir) {
    if (!dir.config.themes.includes(t.id)) out.push(finding("one-direction", `${dir.name} is not drawn with the ${t.id} theme.`));
    if (dir.config.avoid.accents.includes(t.accent)) out.push(finding("one-direction", `${dir.name} avoids the ${t.accent} accent.`, "warning"));
    if (dir.config.avoid.modes.includes(t.mode)) out.push(finding("one-direction", `${dir.name} avoids ${t.mode} mode.`, "warning"));
  }
  if (t.motion && !getMotion(t.motion)) out.push(finding("one-direction", `The motion "${t.motion}" is not registered, so it is ignored.`, "warning"));
  const visible = visibleBlocks(doc);
  const max = foundation<{ maxStrongBands: number }>("color").maxStrongBands;
  const strong = visible.filter((b) => isStrongBand(designOf(b)));
  if (strong.length > max) out.push(finding("one-direction", `The page has ${strong.length} strong bands. The most is ${max}.`));
  visible.forEach((b, i) => {
    const d = designOf(b);
    const prev = i > 0 ? designOf(visible[i - 1]) : null;
    if (prev && isStrongBand(d) && isStrongBand(prev)) out.push(finding("one-direction", "Two strong bands sit side by side.", "error", b.id));
    if (prev && d.background === "tint" && prev.background === "tint") out.push(finding("one-direction", "Two soft tints sit side by side.", "warning", b.id));
  });
  const shapes = new Set(visible.map((b) => designOf(b).buttonShape));
  if (shapes.size > 2) out.push(finding("one-direction", `The page uses ${shapes.size} button shapes. The most is 2.`, "warning"));
  return out;
}
/** layout-fits-content: each layout is registered for its section, suits its content, and is not one the direction avoids. */
export function checkLayoutCompatibility(doc: PortfolioDoc): Finding[] {
  const out: Finding[] = [];
  const dir = getDirection(doc.theme.direction);
  for (const b of doc.blocks) {
    const v = b.design?.variant;
    if (!v) continue;
    if (!isLayoutOf(b.type, v)) { out.push(finding("layout-fits-content", `The layout "${v}" is not registered for this section, so the default is drawn.`, "warning", b.id)); continue; }
    if (!layoutFits(v, b, { profile: doc.profile })) out.push(finding("layout-fits-content", `The ${v} layout does not suit this section's content.`, "warning", b.id));
    if (dir?.config.avoid.layouts.includes(v)) out.push(finding("layout-fits-content", `${dir.name} avoids the ${v} layout.`, "warning", b.id));
  }
  return out;
}
/** theme-contrast: the same eleven text, card, chip, link and button pairs the design tests check, for the backgrounds the page actually uses. */
export function checkContrast(doc: PortfolioDoc, minimum?: number): Finding[] {
  const out: Finding[] = [];
  const minTextContrast = minimum ?? foundation<{ minTextContrast: number }>("color").minTextContrast;
  const base = themeStyle(doc.theme) as Record<string, string>;
  const used = new Set(["plain", ...visibleBlocks(doc).map((b) => designOf(b).background)]);
  for (const bg of used) {
    const p = { ...base, ...(bandPalette(doc.theme, bg as never) ?? {}) };
    const pairs: [string, string, string][] = [
      ["text", p["--pf-fg"], p["--pf-bg"]], ["muted text", p["--pf-muted"], p["--pf-bg"]], ["text on a card", p["--pf-fg"], p["--pf-card"]],
      ["muted text on a card", p["--pf-muted"], p["--pf-card"]], ["chip text", p["--pf-chip-fg"], p["--pf-chip-bg"]], ["links", p["--pf-accent"], p["--pf-bg"]],
      ["solid button text", p["--pf-accent-fg"], p["--pf-accent"]], ["soft button text", p["--pf-fg"], p["--pf-soft-bg"]],
      ["gradient button text", p["--pf-accent-fg"], p["--pf-accent-2"]], ["gradient button text, middle", p["--pf-accent-fg"], mix(p["--pf-accent"], p["--pf-accent-2"], 0.5)],
    ];
    for (const [what, a, b] of pairs) {
      const r = contrast(a, b);
      if (r < minTextContrast) out.push(finding("theme-contrast", `${what} on a ${bg} section has contrast ${r.toFixed(2)}. The minimum is ${minTextContrast}.`));
    }
  }
  return out;
}
/** font-system: at most three font families, and heading sizes inside the allowed range. */
export function checkTypography(doc: PortfolioDoc, limits?: Partial<{ maxFamilies: number; h1Rem: [number, number]; h2Rem: [number, number] }>): Finding[] {
  const out: Finding[] = [];
  const cfg = { ...foundation<{ maxFamilies: number; h1Rem: [number, number]; h2Rem: [number, number] }>("typography"), ...limits };
  const s = themeStyle(doc.theme) as Record<string, string>;
  const families = new Set([s["--pf-font-heading"], s["--pf-font-body"], s["--pf-font-chip"]]);
  if (families.size > cfg.maxFamilies) out.push(finding("font-system", `The page uses ${families.size} font families. The most is ${cfg.maxFamilies}.`));
  const sizes: [string, string, [number, number]][] = [["--pf-h1-size", "Page title", cfg.h1Rem], ["--pf-h2-size", "Section heading", cfg.h2Rem]];
  for (const [key, label, [lo, hi]] of sizes) {
    const rems = [...(s[key] ?? "").matchAll(/([\d.]+)rem/g)].map((m) => parseFloat(m[1]));
    if (rems.some((r) => r < lo || r > hi)) out.push(finding("font-system", `${label} size ${s[key]} is outside ${lo} to ${hi}rem.`));
  }
  return out;
}
const LONG_WORD = 30;
const SKIP_KEYS = new Set(["url", "repoUrl", "doi", "color", "ctaUrl", "email", "key", "href"]);
function listMax(fields: Field[], data: Record<string, unknown>, blockId: string, out: Finding[]) {
  for (const f of fields) {
    if (f.kind === "list" && Array.isArray(data[f.name]) && (data[f.name] as unknown[]).length > f.max) out.push(finding("long-words", `A list has ${(data[f.name] as unknown[]).length} entries. Its limit is ${f.max}.`, "error", blockId));
  }
}
function longWords(value: unknown, key: string, blockId: string, out: Finding[]) {
  if (typeof value === "string") {
    if (SKIP_KEYS.has(key) || /^(https?:|mailto:|data:)/i.test(value.trim())) return;
    if (value.split(/\s+/).some((w) => w.length > LONG_WORD)) out.push(finding("long-words", `A word in "${key || "a field"}" is longer than ${LONG_WORD} characters. It may be hard to read on a phone.`, "warning", blockId));
  } else if (Array.isArray(value)) value.forEach((v) => longWords(v, key, blockId, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) longWords(v, k, blockId, out);
}
/** long-words: no unbroken word over 30 characters in the person's text, and lists within their limits. Reported, never edited. */
export function checkContentOverflow(doc: PortfolioDoc): Finding[] {
  const out: Finding[] = [];
  for (const b of doc.blocks) {
    const def = blockDefinitions.find((d) => d.type === b.type);
    if (def) listMax(def.fields, b.data, b.id, out);
    longWords(b.title, "title", b.id, out);
    longWords(b.data, "", b.id, out);
  }
  for (const [k, v] of Object.entries(doc.profile)) if (typeof v === "string") longWords(v, k, "", out);
  return out;
}
export interface LayoutWishRef { blockId: string }
/** pins-kept: every layout the person chose is the same after a plan, except one they asked to change. */
export function checkPinnedLayouts(before: PortfolioDoc, after: PortfolioDoc, asked: readonly LayoutWishRef[] = []): Finding[] {
  const out: Finding[] = [];
  const askedIds = new Set(asked.map((a) => a.blockId));
  for (const b of before.blocks) {
    const pinned = pinnedLayoutId(b);
    if (!pinned || askedIds.has(b.id)) continue;
    const now: Block | undefined = after.blocks.find((x) => x.id === b.id);
    if (!now || currentLayoutId(now) !== pinned) out.push(finding("pins-kept", "A layout you chose was changed.", "error", b.id));
  }
  return out;
}
/** Every check that runs on a finished plan: the page after it, and what it did to the page before it. */
export function reviewDesign(before: PortfolioDoc, after: PortfolioDoc, asked: readonly LayoutWishRef[] = []): Finding[] {
  return [
    ...checkContentUnchanged(before, after),
    ...checkPinnedLayouts(before, after, asked),
    ...checkDesignConsistency(after),
    ...checkLayoutCompatibility(after),
    ...checkContrast(after),
    ...checkTypography(after),
    ...checkContentOverflow(after),
  ];
}
