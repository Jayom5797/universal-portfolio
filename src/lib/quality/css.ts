import { foundation } from "@/lib/skills/config";
import { MOTIONS } from "@/lib/skills/config";
import type { Finding } from "./types";
/**
 * Checks that read the stylesheet. They run in the test suite and in `npm run skills:validate`, not in the browser:
 * the stylesheet is not shipped as text. A small parser splits the CSS into rules with the at-rules around them, so a
 * check asks "is this animation inside a reduced-motion guard" of the structure instead of searching for words.
 */
export interface CssRule {
  /** The at-rule preludes around the rule, outermost first, for example "@media (prefers-reduced-motion: no-preference)". */
  context: string[];
  /** The selector, or the at-rule prelude for a rule that is itself an at-rule such as @keyframes. */
  prelude: string;
  declarations: { property: string; value: string }[];
  /** Child rules, for @keyframes steps and nested rules. */
  children: CssRule[];
}
interface Block { rules: CssRule[]; decls: CssRule["declarations"]; end: number }
function parseBlock(src: string, start: number, context: string[]): Block {
  const rules: CssRule[] = [];
  const decls: CssRule["declarations"] = [];
  let i = start;
  let buf = "";
  let paren = 0;
  const flushDecl = () => {
    const m = /^\s*([a-zA-Z-]+|--[\w-]+)\s*:\s*([\s\S]*?)\s*$/.exec(buf);
    if (m && buf.trim()) decls.push({ property: m[1].toLowerCase(), value: m[2] });
    buf = "";
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "(") paren++;
    if (c === ")") paren--;
    if (c === '"' || c === "'") {
      buf += c;
      i++;
      while (i < src.length && src[i] !== c) { if (src[i] === "\\") buf += src[i++]; buf += src[i++] ?? ""; }
      buf += src[i] ?? "";
      i++;
      continue;
    }
    if (c === "{" && paren <= 0) {
      const prelude = buf.trim().replace(/\s+/g, " ");
      buf = "";
      const inner = parseBlock(src, i + 1, prelude.startsWith("@") ? [...context, prelude] : context);
      rules.push({ context, prelude, declarations: inner.decls, children: inner.rules });
      i = inner.end + 1;
      continue;
    }
    if (c === "}" && paren <= 0) { flushDecl(); return { rules, decls, end: i }; }
    if (c === ";" && paren <= 0) {
      // A statement at-rule (@import, @tailwind) has no block.
      if (/^\s*@/.test(buf)) { rules.push({ context, prelude: buf.trim(), declarations: [], children: [] }); buf = ""; } else flushDecl();
      i++;
      continue;
    }
    buf += c;
    i++;
  }
  flushDecl();
  return { rules, decls, end: i };
}
/** Removes comments so a word inside one is never read as CSS. */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
export function parseCss(css: string): CssRule[] {
  return parseBlock(stripComments(css), 0, []).rules;
}/** Every rule at any depth, with its at-rule context. Keyframe steps are left inside their @keyframes rule. */
export function flatten(rules: CssRule[]): CssRule[] {
  const out: CssRule[] = [];
  const walk = (list: CssRule[]) => {
    for (const r of list) {
      out.push(r);
      if (!/^@keyframes/i.test(r.prelude)) walk(r.children);
    }
  };
  walk(rules);
  return out;
}
const finding = (check: string, message: string, severity: Finding["severity"] = "error"): Finding => ({ check, severity, message });
/** The stylesheet's rules with the declarations each one holds, ready for the checks below. */
function styleRules(css: string): CssRule[] {
  return flatten(parseCss(css)).filter((r) => r.prelude && !r.prelude.startsWith("@") && r.declarations.length > 0);
}
const keyframes = (css: string) => flatten(parseCss(css)).filter((r) => /^@keyframes\s/i.test(r.prelude));
const isMotionRule = (r: CssRule) => r.prelude.includes("[data-motion");
const guarded = (r: CssRule) => r.context.some((c) => /^@media/i.test(c) && /prefers-reduced-motion:\s*no-preference/i.test(c));
/**
 * Motion presets must not move anything for a visitor who asked for reduced motion. Every animation declared under a
 * `[data-motion]` selector sits inside `@media (prefers-reduced-motion: no-preference)`, nothing loops, and each preset id
 * has rules. Other animations in the stylesheet (the editor's progress indicators) are outside this check by design.
 */
export function checkMotionCss(css: string): Finding[] {
  const out: Finding[] = [];
  const rules = styleRules(css);
  const motionRules = rules.filter(isMotionRule);
  for (const r of motionRules) {
    for (const d of r.declarations) {
      if (d.property === "animation" || d.property === "animation-name") {
        if (!/^none\b/i.test(d.value) && !guarded(r)) out.push(finding("reduced-motion", `${r.prelude} animates outside a prefers-reduced-motion: no-preference block.`));
        if (/\binfinite\b/i.test(d.value)) out.push(finding("reduced-motion", `${r.prelude} loops forever.`));
      }
      if (d.property === "animation-iteration-count" && /infinite/i.test(d.value)) out.push(finding("reduced-motion", `${r.prelude} loops forever.`));
    }
  }
  const text = motionRules.map((r) => r.prelude).join("\n");
  for (const m of MOTIONS) if (!text.includes(`[data-motion="${m.id}"]`)) out.push(finding("reduced-motion", `The motion preset "${m.id}" has no rules in the stylesheet.`));
  return out;
}
const KEYFRAME_PROPS = new Set(["opacity", "transform", "scale", "translate", "rotate"]);
const TRANSITION_PROPS = new Set(["background-color", "border-color", "color", "transform", "box-shadow", "filter", "background-position", "background-size", "background", "opacity", "all"]);
/** Keyframes of the motion presets animate only opacity and transform, and nothing sets will-change. Transitions use the listed cheap properties. */
export function checkPerformanceCss(css: string): Finding[] {
  const out: Finding[] = [];
  const all = flatten(parseCss(css));
  const used = new Set<string>();
  for (const r of all.filter((x) => !x.prelude.startsWith("@") && x.prelude.includes("[data-motion"))) for (const d of r.declarations) if (d.property.startsWith("animation")) for (const n of d.value.split(/[\s,]+/)) used.add(n);
  for (const k of keyframes(css)) {
    const name = k.prelude.replace(/^@keyframes\s+/i, "").trim();
    if (!used.has(name)) continue;
    for (const step of k.children) for (const d of step.declarations) if (!KEYFRAME_PROPS.has(d.property)) out.push(finding("cheap-effects", `Keyframes ${name} animate ${d.property}, which is not opacity or transform.`));
  }
  for (const r of all) for (const d of r.declarations) {
    if (d.property === "will-change") out.push(finding("cheap-effects", `${r.prelude} sets will-change.`));
    if (d.property === "transition-property" || d.property === "transition") {
      const names = d.property === "transition-property" ? d.value.split(",") : splitTop(d.value).map((part) => part.trim().split(/\s+/)[0]);
      for (const n of names.map((x) => x.trim().toLowerCase())) if (n && n !== "none" && !TRANSITION_PROPS.has(n) && !/^\d|^var\(|^inherit$|^initial$/.test(n)) out.push(finding("cheap-effects", `${r.prelude} transitions ${n}, which is not a cheap property.`));
    }
  }
  return out;
}
/** Splits on commas outside parentheses. */
function splitTop(v: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of v) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  return [...parts, cur];
}
/**
 * Layout rules respond to their container, not the window, at the breakpoints the grid foundation lists. A `@media`
 * rule may test motion, hover or print, never a width.
 */
export function checkResponsiveCss(css: string): Finding[] {
  const out: Finding[] = [];
  const { containerBreakpointsRem } = foundation<{ containerBreakpointsRem: number[] }>("grid");
  const known = (rem: number) => containerBreakpointsRem.some((b) => Math.abs(b - rem) < 0.011 || Math.abs(b - 0.01 - rem) < 0.011);
  const seen = new Set<string>();
  for (const r of flatten(parseCss(css))) {
    const p = r.prelude;
    if (/^@media/i.test(p) && /\b(min|max)?-?(width|height)\b/i.test(p.replace(/prefers-|hover|pointer/gi, ""))) seen.add(`media:${p}`);
    if (/^@container/i.test(p)) {
      for (const m of p.matchAll(/(?:min|max)-width:\s*([\d.]+)(rem|px)/gi)) {
        const rem = m[2].toLowerCase() === "px" ? parseFloat(m[1]) / 16 : parseFloat(m[1]);
        if (!known(rem)) seen.add(`container:${p}`);
      }
    }
  }
  for (const s of seen) out.push(finding("container-queries", s.startsWith("media:") ? `Uses a viewport width query: ${s.slice(6)}.` : `A container query uses a width that is not a grid breakpoint: ${s.slice(10)}.`));
  return out;
}
