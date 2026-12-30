import { getBlockDefinition } from "@/blocks/definitions";
import { norm } from "@/lib/ai/grounding";
import { skillFor, type CreateKind, type EntrySpec, type Length } from "@/lib/ai/section-skills";
import { parseDoc } from "@/lib/doc";
import type { Block, PortfolioDoc } from "@/lib/schema";

/**
 * Regenerate: rewrite the wording of one section. Shared by the browser (to enable the button and apply the
 * result) and the server (to decide what the model sees and whether its answer is acceptable).
 *
 * The model only ever sees and returns plain text for fixed slots. It cannot change links, dates, files or
 * structure, and a guard rejects text that adds a number, a name or a claim that is not already in the portfolio.
 */

export type Key = string | number;
export type SlotTarget = { kind: "profile" } | { kind: "block"; blockId: string };

/** One piece of text that may be rewritten. `keys` is the path inside the profile or the block. */
export interface Slot {
  id: number;
  target: SlotTarget;
  keys: Key[];
  label: string;
  text: string;
  max: number;
  multiline: boolean;
}

/** A change the browser may apply: it is applied only while the text still equals `before`. */
export interface Patch {
  target: SlotTarget;
  keys: Key[];
  before: unknown;
  after: unknown;
}

export interface SkillGroup {
  name: string;
  items: string[];
}

export function blockName(b: Block): string {
  return b.title || getBlockDefinition(b.type)?.label || b.type;
}

/* ---------- which text can be rewritten ---------- */

interface FieldSpec { key: string; label: string; max: number; multiline: boolean }
interface ListSpec { list: string; title: (item: Record<string, unknown>) => string; fields: FieldSpec[] }

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const joined = (...parts: unknown[]) => parts.map(text).filter(Boolean).join(", ");

const BLOCK_FIELDS: Record<string, FieldSpec[]> = {
  about: [{ key: "body", label: "About text", max: 4000, multiline: true }],
  text: [{ key: "body", label: "Text", max: 6000, multiline: true }],
  caseStudy: [
    { key: "context", label: "Context and problem", max: 3000, multiline: true },
    { key: "approach", label: "Approach", max: 3000, multiline: true },
    { key: "outcome", label: "Outcome", max: 3000, multiline: true },
  ],
  equipment: [{ key: "intro", label: "Intro", max: 600, multiline: true }],
  model3d: [{ key: "caption", label: "Description", max: 1500, multiline: true }],
  document: [{ key: "description", label: "Description", max: 1000, multiline: true }],
  contact: [{ key: "message", label: "Message", max: 600, multiline: true }],
};

const LIST_FIELDS: Record<string, ListSpec[]> = {
  projects: [{ list: "items", title: (i) => text(i.title), fields: [
    { key: "summary", label: "Summary", max: 1200, multiline: true },
    { key: "outcome", label: "Outcome", max: 400, multiline: false },
  ] }],
  experience: [{ list: "items", title: (i) => joined(i.role, i.org), fields: [{ key: "summary", label: "What they did", max: 1500, multiline: true }] }],
  education: [{ list: "items", title: (i) => joined(i.degree, i.institution), fields: [{ key: "notes", label: "Notes", max: 800, multiline: true }] }],
  equipment: [{ list: "items", title: (i) => text(i.name), fields: [{ key: "notes", label: "What they did with it", max: 300, multiline: false }] }],
  publications: [{ list: "items", title: (i) => text(i.title), fields: [{ key: "summary", label: "Summary", max: 1500, multiline: true }] }],
  resources: [{ list: "items", title: (i) => text(i.title), fields: [{ key: "description", label: "Description", max: 1000, multiline: true }] }],
  repos: [{ list: "items", title: (i) => text(i.name), fields: [{ key: "description", label: "Description", max: 400, multiline: false }] }],
};

/** Sections whose content is facts or other people's words. Their button stays inactive and says why. */
const NOT_REWRITTEN: Record<string, string> = {
  testimonials: "Quotes are other people's words, so Prism AI never rewrites them.",
  chart: "Labels and numbers are facts, so Prism AI does not rewrite them.",
  links: "A link's wording depends on where it goes, which Prism AI cannot see. Edit these yourself.",
  gallery: "Captions describe your images, which Prism AI cannot see. Edit these yourself.",
};

const EMPTY = "There is nothing to reword here yet. Describe it in your details and Prism AI writes a first version from them. It never invents content.";

export function skillGroups(block: Block): SkillGroup[] {
  const raw = (block.data as { groups?: unknown }).groups;
  if (!Array.isArray(raw)) return [];
  return raw.map((g) => {
    const o = (g ?? {}) as { name?: unknown; items?: unknown };
    return { name: text(o.name), items: Array.isArray(o.items) ? o.items.map(text).filter(Boolean) : [] };
  });
}

/**
 * The pieces of text a section can have rewritten. With `includeEmpty`, empty text fields are included too, so a
 * first version can be written into them from the person's details. List entries are never created this way.
 */
export function collectSlots(doc: PortfolioDoc, block: Block, includeEmpty = false): Slot[] {
  const slots: Slot[] = [];
  const add = (target: SlotTarget, keys: Key[], label: string, value: unknown, spec: { max: number; multiline: boolean }) => {
    const present = typeof value === "string" && value.trim() !== "";
    const empty = includeEmpty && (value === undefined || value === null || (typeof value === "string" && value.trim() === ""));
    if (present || empty) slots.push({ id: slots.length + 1, target, keys, label, text: present ? (value as string) : "", max: spec.max, multiline: spec.multiline });
  };
  if (block.type === "hero") {
    const target: SlotTarget = { kind: "profile" };
    add(target, ["headline"], "Headline under the name", doc.profile.headline, { max: 160, multiline: false });
    add(target, ["bio"], "Short bio", doc.profile.bio, { max: 4000, multiline: true });
    return slots;
  }
  const target: SlotTarget = { kind: "block", blockId: block.id };
  const data = block.data as Record<string, unknown>;
  for (const f of BLOCK_FIELDS[block.type] ?? []) add(target, ["data", f.key], f.label, data[f.key], f);
  if (includeEmpty) return slots;
  for (const spec of LIST_FIELDS[block.type] ?? []) {
    const items = Array.isArray(data[spec.list]) ? (data[spec.list] as Record<string, unknown>[]) : [];
    items.forEach((item, i) => {
      const title = spec.title(item ?? {});
      for (const f of spec.fields) add(target, ["data", spec.list, i, f.key], title ? `${f.label}, for "${title}"` : f.label, item?.[f.key], f);
    });
  }
  return slots;
}

export type RegenCheck = { ok: true; kind: "text" | "skills"; count: number } | { ok: false; reason: string };

/** Whether the Regenerate button can act on this section, and if not, a sentence saying why. */
export function describeRegen(doc: PortfolioDoc, block: Block): RegenCheck {
  if (block.type === "skills") {
    const n = skillGroups(block).reduce((sum, g) => sum + g.items.length, 0);
    return n >= 3 ? { ok: true, kind: "skills", count: n } : { ok: false, reason: "Add at least three skills first. Prism AI regroups the skills you have and never adds new ones." };
  }
  if (NOT_REWRITTEN[block.type]) return { ok: false, reason: NOT_REWRITTEN[block.type] };
  if (block.type !== "hero" && !BLOCK_FIELDS[block.type] && !LIST_FIELDS[block.type]) return { ok: false, reason: "Prism AI cannot rewrite this kind of section." };
  const count = collectSlots(doc, block).length;
  return count ? { ok: true, kind: "text", count } : { ok: false, reason: EMPTY };
}

/** What the Regenerate panel offers for one section right now. */
export interface RegenCapability {
  /** Something can be done: reword what is there, or create from details. */
  usable: boolean;
  /** Why not, when nothing can be done. */
  reason: string | null;
  canReword: boolean;
  create: CreateKind;
  /** Nothing to reword, so the person must write details. */
  needsDetails: boolean;
  /** What happens with no details, and with details. Null when that is not possible. */
  doesWithout: string | null;
  doesWith: string | null;
  purpose: string;
  detailsHint: string;
}

export function capability(doc: PortfolioDoc, block: Block): RegenCapability {
  const skill = skillFor(block.type);
  const create: CreateKind = skill?.create ?? "none";
  const reword = describeRegen(doc, block);
  const canReword = reword.ok;
  const usable = canReword || create !== "none";
  const reason = usable ? null : (NOT_REWRITTEN[block.type] ?? (reword.ok ? null : reword.reason));
  const doesWithout = !canReword ? null
    : reword.ok && reword.kind === "skills" ? "Regroups your skills. It never adds or removes one."
    : "Rewords the text that is here and keeps every fact.";
  const doesWith = create === "text" ? "Writes this section using your details and what is already here."
    : create === "list" ? "Adds new entries written from your details. Your existing entries stay as they are."
    : create === "skills" ? "Regroups your skills and adds the ones you name in your details."
    : null;
  return {
    usable,
    reason,
    canReword,
    create,
    needsDetails: !canReword && create !== "none",
    doesWithout,
    doesWith,
    purpose: skill?.purpose ?? "",
    detailsHint: skill?.detailsHint ?? "",
  };
}

export type RegenMode = "reword" | "skills" | "rewrite" | "add";

/** Which flow a request takes, or why it cannot. Used by the server so a request can never do more than the panel offers. */
export function planRegen(doc: PortfolioDoc, block: Block, hasDetails: boolean): { ok: true; mode: RegenMode } | { ok: false; error: string } {
  const cap = capability(doc, block);
  if (!cap.usable) return { ok: false, error: cap.reason ?? "Prism AI cannot rewrite this kind of section." };
  if (hasDetails) {
    if (cap.create === "none") return { ok: false, error: "Details cannot be used in this section, because its content is imported. Clear the details to reword what is there." };
    return { ok: true, mode: cap.create === "text" ? "rewrite" : cap.create === "list" ? "add" : "skills" };
  }
  if (!cap.canReword) return { ok: false, error: cap.reason ?? EMPTY };
  return { ok: true, mode: block.type === "skills" ? "skills" : "reword" };
}

/* ---------- applying a result ---------- */

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

function getAt(root: unknown, keys: Key[]): unknown {
  let cur: unknown = root;
  for (const k of keys) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string | number, unknown>)[k];
  }
  return cur;
}

function setAt(root: unknown, keys: Key[], value: unknown): unknown {
  if (!keys.length) return value;
  const [head, ...rest] = keys;
  const copy: Record<string | number, unknown> | unknown[] = Array.isArray(root) ? [...root] : { ...((root ?? {}) as object) };
  (copy as Record<string | number, unknown>)[head] = setAt((root as Record<string | number, unknown> | undefined)?.[head], rest, value);
  return copy;
}

/** JSON with sorted keys, so two equal values compare equal whatever order their keys were built in. */
export function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v) ?? "null";
}

/**
 * Applies patches to the current document. A patch is skipped when its text was edited since the request began,
 * so waiting for the model never overwrites typing. Throws if the result is not a valid document.
 */
export function applyPatches(doc: PortfolioDoc, patches: Patch[]): { doc: PortfolioDoc; applied: number; skipped: number } {
  let next = doc;
  let applied = 0;
  let skipped = 0;
  for (const p of patches) {
    const unsafe = p.keys.some((k) => (typeof k === "string" ? FORBIDDEN.has(k) : !Number.isInteger(k) || k < 0));
    if (unsafe || !p.keys.length) { skipped++; continue; }
    if (p.target.kind === "profile") {
      if (canon(getAt(next.profile, p.keys)) !== canon(p.before)) { skipped++; continue; }
      next = { ...next, profile: setAt(next.profile, p.keys, p.after) as PortfolioDoc["profile"] };
    } else {
      const id = p.target.blockId;
      const block = next.blocks.find((b) => b.id === id);
      if (!block || canon(getAt(block, p.keys)) !== canon(p.before)) { skipped++; continue; }
      next = { ...next, blocks: next.blocks.map((b) => (b.id === id ? (setAt(b, p.keys, p.after) as Block) : b)) };
    }
    applied++;
  }
  if (!applied) return { doc, applied: 0, skipped };
  const parsed = parseDoc(next);
  if (!parsed.ok) throw new Error(`The rewrite could not be applied: ${parsed.error}`);
  return { doc: parsed.doc, applied, skipped };
}

/* ---------- is the new text acceptable ---------- */

/** Every string in the document that says something about the person. Links, files and ids are left out. */
export function docText(doc: PortfolioDoc): string {
  const out: string[] = [];
  const skip = new Set(["key", "url", "repoUrl", "ctaUrl", "mime", "id", "doi"]);
  const walk = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!skip.has(k)) walk(x);
  };
  walk(doc.profile);
  for (const b of doc.blocks) { out.push(b.title); walk(b.data); }
  return out.join("\n");
}

export interface Ground { text: string; words: Set<string>; prefixes: Set<string>; numbers: Set<string> }

function addWord(set: Set<string>, w: string) {
  set.add(w);
  const t = w.replace(/^[.\-/]+|[.\-/]+$/g, "");
  if (t) set.add(t);
  if (/[-/]/.test(t)) for (const part of t.split(/[-/]/)) if (part) set.add(part);
}

function wordSet(s: string): Set<string> {
  const set = new Set<string>();
  for (const w of norm(s).split(" ")) if (w) addWord(set, w);
  return set;
}

const digitsIn = (s: string): string[] => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,(?=\d{3}(?!\d))/g, ""));

export function buildGround(source: string): Ground {
  const words = wordSet(source);
  const prefixes = new Set<string>();
  for (const w of words) if (w.length >= 5) prefixes.add(w.slice(0, 5));
  return { text: source.toLowerCase(), words, prefixes, numbers: new Set(digitsIn(source)) };
}

/** Names and technical terms: capitalised words inside a sentence, ACRONYMS, CamelCase and terms like Next.js or C++. */
function properTokens(s: string): string[] {
  const out: string[] = [];
  for (const sentence of s.split(/(?<=[.!?])\s+|\n+/)) {
    sentence.split(/\s+/).filter(Boolean).forEach((raw, i) => {
      const w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "");
      // Numbers are judged by the number check. "I" and its contractions are pronouns, not names.
      if (!w || /^\d/.test(w) || /^I(?:['’][a-z]+)?$/.test(w)) return;
      const technical = /\p{Ll}\p{Lu}/u.test(w) || /^\p{Lu}{2,}/u.test(w) || /[.+#]/.test(w.slice(1));
      if (i === 0 && !technical) return;
      if (/^\p{Lu}/u.test(w) || technical) out.push(w);
    });
  }
  return out;
}

/** Everyday function words. They carry no facts, so they do not count when judging whether wording is new. */
const FUNCTION_WORDS = new Set([
  "that", "their", "with", "from", "which", "have", "been", "into", "your", "they", "them", "this", "these", "those", "what", "when",
  "where", "also", "more", "most", "very", "such", "than", "then", "there", "about", "over", "under", "each", "only", "other", "some",
  "will", "would", "could", "should", "while", "using", "used", "make", "made", "does", "done", "just", "like", "both", "many", "much",
  "every", "after", "before", "between", "through", "across", "within", "being", "were", "was", "are", "has", "had", "its", "who", "how",
]);

/** The words of a text that carry meaning: four or more letters and not a function word. */
function contentWords(t: string): string[] {
  return [...wordSet(t)].filter((w) => /^[a-z]{4,}$/.test(w) && !FUNCTION_WORDS.has(w));
}

const NUMBER_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|million|dozen|dozens|double|doubled|triple|tripled)\b/g;

/**
 * Praise and claims about skill, feeling or standing. A rewrite may use one only if the person already did,
 * because "proficient" or "passionate" says more about them than "I use TypeScript" does.
 */
const CLAIMS = [
  "award-winning", "award winning", "world-class", "world class", "renowned", "industry-leading", "best-in-class", "top-tier", "top-notch",
  "cutting-edge", "state-of-the-art", "proven track record", "years of experience", "seasoned", "expert", "expertise", "proficient",
  "proficiency", "skilled", "highly skilled", "passionate", "passion", "dedicated", "experienced", "accomplished", "talented", "exceptional",
  "outstanding", "extensive", "innovative", "results-driven", "visionary", "mastery", "adept", "versatile",
];

const hasWord = (haystack: string, term: string) => new RegExp(`(^|[^a-z])${term.replace(/[-\s]/g, "[-\\s]")}([^a-z]|$)`).test(haystack);

export function cleanText(raw: unknown, original: string, multiline: boolean): string {
  let t = typeof raw === "string" ? raw : "";
  t = t.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  t = t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/`+/g, "").replace(/^#{1,6}\s+/gm, "");
  if (!/^\s*[-•*]\s+/m.test(original)) t = t.replace(/^\s*[-•*]\s+/gm, "");
  t = t.trim();
  if (/^"[^"]*"$/.test(t) || /^“[^”]*”$/.test(t)) t = t.slice(1, -1).trim();
  t = multiline ? t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n") : t.replace(/\s*\n+\s*/g, " ").replace(/ {2,}/g, " ");
  return t;
}

export type RewriteCheck = { ok: true; text: string; changed: boolean } | { ok: false; problems: string[] };

/**
 * Accepts a rewrite only if it keeps the facts of the original and adds none. With an empty original the text is
 * new, written from the person's details: there is nothing to keep, but every number and name must still come from
 * the portfolio or the details (both are in `ground`).
 */
export function checkRewrite(slot: Slot, raw: unknown, ground: Ground, opts: { length?: Length } = {}): RewriteCheck {
  const t = cleanText(raw, slot.text, slot.multiline);
  if (!t) return { ok: false, problems: ["it is empty"] };
  const problems: string[] = [];

  const fresh = !slot.text.trim();
  const length = opts.length ?? "same";
  const o = slot.text.length;
  const factor = length === "longer" ? 2.4 : length === "shorter" ? 1.15 : 1.6;
  const pad = length === "longer" ? 160 : 60;
  const upper = Math.min(slot.max, Math.max(Math.ceil(o * factor), o + pad));
  if (t.length > slot.max) problems.push(`it is longer than the ${slot.max} character limit`);
  else if (!fresh && t.length > upper) problems.push(`it is much longer than the original (keep it under ${upper} characters)`);
  if (!fresh && o >= 60 && t.length < o * (length === "shorter" ? 0.25 : 0.4)) problems.push("it is much shorter than the original, so it drops information");

  const before = new Set(digitsIn(slot.text));
  const after = new Set(digitsIn(t));
  const added = [...after].filter((n) => !ground.numbers.has(n));
  if (added.length) problems.push(`it adds the number ${added.slice(0, 3).map((n) => `"${n}"`).join(", ")}, which is not in your portfolio or details`);
  const dropped = [...before].filter((n) => !after.has(n));
  if (dropped.length) problems.push(`it drops the number ${dropped.slice(0, 3).map((n) => `"${n}"`).join(", ")}; keep every number as digits`);
  const lower = t.toLowerCase();
  const spelled = (lower.match(NUMBER_WORDS) ?? []).filter((w) => !ground.text.includes(w));
  if (spelled.length) problems.push(`it adds the spelled-out number "${spelled[0]}", which is not in your portfolio or details`);

  const afterWords = wordSet(t);
  // A name is known when every part of it (apostrophes and hyphens split it) is in the portfolio.
  const knownName = (w: string) => norm(w).split(" ").filter((p) => p.length > 1).every((p) => ground.words.has(p));
  const names = properTokens(t).filter((w) => !knownName(w));
  if (names.length) problems.push(`it adds ${names.slice(0, 3).map((n) => `"${n}"`).join(", ")}, which is not in your portfolio or details`);
  const origNames = [...new Set(properTokens(slot.text).map((w) => norm(w)).filter(Boolean))];
  const lostNames = origNames.filter((w) => !w.split(" ").filter((p) => p.length > 1).every((p) => afterWords.has(p)));
  if (origNames.length && lostNames.length / origNames.length > 0.2) problems.push(`it drops ${lostNames.slice(0, 3).map((n) => `"${n}"`).join(", ")}; keep every name and term`);

  const claims = CLAIMS.filter((c) => hasWord(lower, c) && !hasWord(ground.text, c));
  if (claims.length) problems.push(`it adds praise ("${claims[0]}") that you did not write; describe what they did, not how good they are`);

  const content = contentWords(t);
  if (content.length >= 5) {
    const known = content.filter((w) => ground.words.has(w) || (w.length >= 5 && ground.prefixes.has(w.slice(0, 5)))).length;
    if (known / content.length < (fresh ? 0.45 : 0.6)) problems.push(fresh ? "most of its words are new, so it is not based on what you wrote" : "most of its words are new, so it is not a rewording of what you wrote");
  }

  if (problems.length) return { ok: false, problems };
  return { ok: true, text: t, changed: norm(t) !== norm(slot.text) };
}

/** The term as the person wrote it in their details, or null when the details do not contain it as a whole word. */
export function inDetails(details: string, term: string): string | null {
  const t = term.trim();
  if (!t || t.length > 60 || !details) return null;
  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = new RegExp(`(?<![\\p{L}\\p{N}+#.])${esc}(?![\\p{L}\\p{N}+#])`, "iu").exec(details);
  return m ? m[0] : null;
}

/**
 * Skills are regrouped: every skill the person already has stays, each exactly once, in any grouping. With
 * `details`, a skill the person names in them may be added, spelled the way they wrote it. Nothing else may be.
 */
export function checkSkills(original: SkillGroup[], proposed: unknown, details = ""): { ok: true; groups: SkillGroup[]; changed: boolean; added: string[] } | { ok: false; problems: string[] } {
  if (!Array.isArray(proposed) || !proposed.length) return { ok: false, problems: ["it did not return any groups"] };
  const canonical = new Map<string, string>();
  for (const g of original) for (const item of g.items) canonical.set(item.trim().toLowerCase(), item);
  const had = new Set(canonical.keys());
  const added: string[] = [];
  const seen = new Set<string>();
  const groups: SkillGroup[] = [];
  const problems: string[] = [];
  for (const g of proposed as { name?: unknown; items?: unknown }[]) {
    const name = text(g?.name).replace(/\s+/g, " ").slice(0, 60);
    if (!name) { problems.push("a group has no name"); continue; }
    if (/\d/.test(name)) problems.push(`the group name "${name}" contains a number`);
    const items: string[] = [];
    for (const raw of Array.isArray(g?.items) ? g.items : []) {
      const key = text(raw).toLowerCase();
      let known = canonical.get(key);
      if (!known) {
        const named = inDetails(details, text(raw));
        if (named) { known = named; canonical.set(key, named); }
      }
      if (!known) { problems.push(`it added the skill "${text(raw).slice(0, 40)}", which is not in your skills or your details`); continue; }
      if (seen.has(key)) { problems.push(`it repeated the skill "${known}"`); continue; }
      seen.add(key);
      if (!had.has(key)) added.push(known);
      items.push(known);
    }
    if (items.length) groups.push({ name, items });
  }
  const missing = [...canonical.keys()].filter((k) => !seen.has(k));
  if (missing.length) problems.push(`it dropped the skill${missing.length > 1 ? "s" : ""} ${missing.slice(0, 3).map((k) => `"${canonical.get(k)}"`).join(", ")}`);
  if (groups.length > 8) problems.push("it made more than 8 groups");
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const alone = (list: SkillGroup[]) => list.filter((g) => g.items.length === 1).length;
  if (total >= 5 && alone(groups) > alone(original)) problems.push("it put a skill in a group of its own; put related skills together in groups of two or more");
  if (total >= 4 && groups.length < 2) problems.push("it put every skill in one group; make two or more groups");
  if (problems.length) return { ok: false, problems: [...new Set(problems)].slice(0, 4) };
  return { ok: true, groups, added, changed: canon(groups) !== canon(original.map((g) => ({ name: g.name, items: g.items }))) };
}

/* ---------- new entries written from the person's details ---------- */

/** Problems with a piece of new text: a number, name, claim or wording that is not in the portfolio or the details. */
function freshProblems(t: string, ground: Ground, minWords: number, knownRatio: number): string[] {
  const problems: string[] = [];
  const added = [...new Set(digitsIn(t))].filter((n) => !ground.numbers.has(n));
  if (added.length) problems.push(`it adds the number ${added.slice(0, 3).map((n) => `"${n}"`).join(", ")}, which is not in your details`);
  const lower = t.toLowerCase();
  const spelled = (lower.match(NUMBER_WORDS) ?? []).filter((w) => !ground.text.includes(w));
  if (spelled.length) problems.push(`it adds the spelled-out number "${spelled[0]}", which is not in your details`);
  const knownName = (w: string) => norm(w).split(" ").filter((p) => p.length > 1).every((p) => ground.words.has(p));
  const names = properTokens(t).filter((w) => !knownName(w));
  if (names.length) problems.push(`it adds ${names.slice(0, 3).map((n) => `"${n}"`).join(", ")}, which is not in your details`);
  const claims = CLAIMS.filter((c) => hasWord(lower, c) && !hasWord(ground.text, c));
  if (claims.length) problems.push(`it adds praise ("${claims[0]}") that you did not write; say what was done, not how good it was`);
  const content = contentWords(t);
  if (content.length >= minWords) {
    const known = content.filter((w) => ground.words.has(w) || (w.length >= 5 && ground.prefixes.has(w.slice(0, 5)))).length;
    if (known / content.length < knownRatio) problems.push("most of its words are new, so it is not based on what you wrote");
  }
  return problems;
}

const STOP_WORDS = new Set(["of", "and", "the", "in", "at", "for", "to", "an", "on", "with", "by", "as", "or", "from"]);

/**
 * A fact field (title, role, organisation, school, dates) is copied from the details, so every word and every number
 * in it must be there. Unlike a sentence, its first word is checked too: a one-word organisation is a name.
 */
function factProblems(s: string, ground: Ground): string[] {
  const problems: string[] = [];
  const addedNumbers = [...new Set(digitsIn(s))].filter((n) => !ground.numbers.has(n));
  if (addedNumbers.length) problems.push(`it adds the number ${addedNumbers.slice(0, 3).map((n) => `"${n}"`).join(", ")}, which is not in your details`);
  const unknown = s.split(/\s+/).map((raw) => raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "")).filter((w) => {
    const n = norm(w);
    if (!n || n.length < 2 || /^\d/.test(n) || STOP_WORDS.has(n)) return false;
    return !(ground.words.has(n) || (n.length >= 6 && ground.prefixes.has(n.slice(0, 5))));
  });
  if (unknown.length) problems.push(`it adds ${unknown.slice(0, 3).map((w) => `"${w}"`).join(", ")}, which is not in your details`);
  const claims = CLAIMS.filter((c) => hasWord(s.toLowerCase(), c) && !hasWord(ground.text, c));
  if (claims.length) problems.push(`it adds praise ("${claims[0]}") that you did not write`);
  return problems;
}

/** A tool or term is known when every word of it appears in the portfolio or the details. */
function termKnown(term: string, ground: Ground): boolean {
  const parts = norm(term).split(" ").filter(Boolean);
  return parts.length > 0 && parts.every((p) => ground.words.has(p));
}

const oneLine = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim() : "");

export interface EntryProblem { label: string; problems: string[] }
export interface EntriesResult { accepted: Record<string, unknown>[]; rejected: EntryProblem[]; duplicates: string[] }

type EntryCheck = { ok: true; entry: Record<string, unknown> } | { ok: false; label: string; problems: string[] };

function checkEntry(spec: EntrySpec, raw: unknown, ground: Ground): EntryCheck {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!o) return { ok: false, label: `an ${spec.noun}`, problems: ["it is not an entry"] };
  const label = spec.idKeys.map((k) => oneLine(o[k])).filter(Boolean).join(", ").slice(0, 80) || `an ${spec.noun}`;
  const problems: string[] = [];
  const entry: Record<string, unknown> = {};
  for (const f of spec.fields) {
    const v = o[f.key];
    if (f.kind === "tags") {
      const items = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      const tags: string[] = [];
      for (const item of items) {
        const s = oneLine(item).slice(0, f.max);
        if (!s) continue;
        if (!termKnown(s, ground)) problems.push(`${f.key}: "${s}" is not in your details`);
        else if (!tags.some((t) => t.toLowerCase() === s.toLowerCase())) tags.push(s);
      }
      entry[f.key] = tags.slice(0, 40);
      continue;
    }
    if (f.kind === "select") {
      const s = oneLine(v).toLowerCase();
      entry[f.key] = f.options?.includes(s) ? s : (f.fallback ?? f.options?.[0] ?? "");
      continue;
    }
    const s = oneLine(v);
    if (s.length > f.max) { problems.push(`${f.key}: it is longer than ${f.max} characters`); continue; }
    if (s) for (const p of f.kind === "fact" ? factProblems(s, ground) : freshProblems(s, ground, 2, 0.5)) problems.push(`${f.key}: ${p}`);
    entry[f.key] = s;
  }
  if (!spec.idKeys.some((k) => text(entry[k]))) problems.push(`it has no ${spec.idKeys[0]}`);
  return problems.length ? { ok: false, label, problems: [...new Set(problems)].slice(0, 4) } : { ok: true, entry };
}

const entryKeyOf = (e: Record<string, unknown>, idKeys: string[]) => idKeys.map((k) => norm(text(e[k]))).filter(Boolean).join("|");

/**
 * Checks entries the model wrote from the person's details. Every fact (title, role, organisation, dates, tools)
 * must be in the details or the portfolio; prose may not add numbers, names or praise. An entry that repeats one
 * the section already has is dropped. At most `max` entries are accepted.
 */
export function checkEntries(spec: EntrySpec, existing: unknown[], proposed: unknown, ground: Ground, max: number): EntriesResult {
  if (!Array.isArray(proposed)) return { accepted: [], rejected: [{ label: "the answer", problems: ["it did not contain a list of entries"] }], duplicates: [] };
  const have = new Set(existing.map((e) => entryKeyOf((e ?? {}) as Record<string, unknown>, spec.idKeys)).filter(Boolean));
  const accepted: Record<string, unknown>[] = [];
  const rejected: EntryProblem[] = [];
  const duplicates: string[] = [];
  for (const raw of proposed) {
    if (accepted.length >= max) break;
    const r = checkEntry(spec, raw, ground);
    if (!r.ok) { rejected.push({ label: r.label, problems: r.problems }); continue; }
    const key = entryKeyOf(r.entry, spec.idKeys);
    if (key && have.has(key)) { duplicates.push(spec.idKeys.map((k) => text(r.entry[k])).filter(Boolean).join(", ")); continue; }
    if (key) have.add(key);
    accepted.push(r.entry);
  }
  return { accepted, rejected, duplicates };
}

/* ---------- reading the model's answer ---------- */

/**
 * Repairs the small slips models make when they write JSON, as seen from Amazon Nova Pro: a stray closing bracket
 * or brace (`]]}`, `}}`), a stray quote or semicolon outside a string (`]'}`, `};`), and an answer cut off before
 * its closing brackets. Reads one value starting at `start`; anything after it is ignored.
 */
function repairFrom(s: string, start: number): string {
  const out: string[] = [];
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      out.push(ch);
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; out.push(ch); continue; }
    if (ch === "{" || ch === "[") { stack.push(ch === "{" ? "}" : "]"); out.push(ch); continue; }
    if (ch === "}" || ch === "]") {
      if (stack[stack.length - 1] !== ch) continue; // a stray closer
      stack.pop();
      out.push(ch);
      if (!stack.length) break; // the value is complete; whatever follows is chatter
      continue;
    }
    if (ch === "'" || ch === ";" || ch === "`") continue;
    out.push(ch);
  }
  // Cut off in the middle of a string: the text is incomplete, so it is not repaired and not used.
  if (inString) return "";
  let text = out.join("");
  text = text.replace(/[,:\s]+$/, "");
  while (stack.length) text += stack.pop();
  return text;
}

export function parseLooseJson(s: string): unknown {
  const stripped = s.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(stripped);
  } catch { /* repair below */ }
  // The answer may start with chatter, so try the first few places where a value could begin.
  const starts: number[] = [];
  for (let i = 0; i < stripped.length && starts.length < 5; i++) if (stripped[i] === "{" || stripped[i] === "[") starts.push(i);
  for (const start of starts) {
    const fixed = repairFrom(stripped, start);
    for (const candidate of [fixed, fixed.replace(/,\s*([}\]])/g, "$1")]) {
      try {
        const v = JSON.parse(candidate);
        if (v && typeof v === "object") return v;
      } catch { /* try the next one */ }
    }
  }
  return null;
}

/** Accepts {texts:[{id,text}]}, a bare array, or {"1":"..."}; whatever the model chose. */
export function extractTexts(raw: unknown): Map<number, unknown> {
  const out = new Map<number, unknown>();
  const take = (id: unknown, value: unknown) => {
    const n = typeof id === "number" ? id : typeof id === "string" && /^\d+$/.test(id) ? Number(id) : NaN;
    if (Number.isInteger(n) && n > 0 && !out.has(n)) out.set(n, value);
  };
  const visit = (x: unknown, depth: number) => {
    if (depth > 3 || x == null) return;
    if (Array.isArray(x)) {
      for (const it of x) if (it && typeof it === "object") { const o = it as Record<string, unknown>; take(o.id, o.text ?? o.value); }
      return;
    }
    if (typeof x === "object") {
      const o = x as Record<string, unknown>;
      for (const key of ["texts", "result", "output", "items", "answers"]) if (key in o) visit(o[key], depth + 1);
      if (!out.size) for (const [k, v] of Object.entries(o)) if (/^\d+$/.test(k)) take(k, v);
    }
  };
  visit(typeof raw === "string" ? parseLooseJson(raw) : raw, 0);
  return out;
}

/**
 * Names and technical terms in `details` that appear nowhere in `covered`. When entries were written from the
 * details, a name that none of them mentions usually belongs to an item the model skipped.
 */
export function uncoveredNames(details: string, covered: string): { missing: string[]; total: number } {
  const have = wordSet(covered);
  const names = [...new Set(properTokens(details).map((w) => norm(w)).filter((n) => n.length > 1))];
  const missing = names.filter((n) => !n.split(" ").every((p) => have.has(p)));
  return { missing, total: names.length };
}

/** Accepts {entries:[...]}, a bare array, or a few other wrappers. */
export function extractEntries(raw: unknown): unknown {
  const v = typeof raw === "string" ? parseLooseJson(raw) : raw;
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of ["entries", "items", "result"]) {
      if (Array.isArray(o[k])) return o[k];
      if (o[k] && typeof o[k] === "object") { const inner = extractEntries(o[k]); if (inner) return inner; }
    }
  }
  return null;
}

export function extractGroups(raw: unknown): unknown {
  const v = typeof raw === "string" ? parseLooseJson(raw) : raw;
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.groups)) return o.groups;
    if (o.result && typeof o.result === "object") return extractGroups(o.result);
  }
  return null;
}
