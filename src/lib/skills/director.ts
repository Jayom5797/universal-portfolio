import { ctaTargets, designOf, sameDesign } from "@/lib/design";
import { detectLayoutRequest } from "@/lib/ai/layout-intent";
import { reviewDesign, type Finding } from "@/lib/quality/checks";
import type { Block, BlockDesign, PortfolioDoc, ThemeSettings } from "@/lib/schema";
import {
  compositionShapes, containsPhrase, densityLevel, detectProfession, DIRECTIONS, directionByKeyword, foundation, getDirection, getMotion, getProfession,
  MOTIONS, professionByKeyword, rhythmPattern, type DetectedProfession, type DirectionConfig, type ProfessionConfig,
} from "./config";
import { currentLayoutId, isLayoutOf, isPinned, pinnedLayoutId, restrictToLayout } from "./design-apply";
import { layoutFits } from "./layout-fit";
import { skillForSection } from "./selector";
/**
 * The global design director. It plans the look of a whole portfolio from the person's choices and the page's own
 * content, in code, with no model. A model is used only for free text that names nothing the code recognises, and even
 * then it only picks a direction, a motion and a profession from fixed menus (see `parseChoice`); this file then builds
 * the plan. The plan changes the theme tokens, each section's design options and the layouts of sections the person has
 * not pinned. It never changes a word of content, never reorders or adds sections, and never replaces a pinned layout
 * unless the person asked for that layout in words.
 */
/** What a person or a model may choose. Every field is optional and checked against the registry. */
export interface DesignChoice {
  direction?: string;
  motion?: string;
  profession?: string;
}
export interface LayoutWish { blockId: string; section: string; variantId: string | null }
export interface InterpretedWishes {
  choice: DesignChoice;
  layouts: LayoutWish[];
  /** The wishes named something the code could read, so no model is needed. */
  understood: boolean;
  /** The wishes have text but none of it was understood: one compact model call may interpret them. */
  needsAi: boolean;
}
/** Words for motion presets. The longest phrase found wins. Presets have no other keywords. */
const MOTION_WORDS: readonly (readonly [string, readonly string[]])[] = [
  ["still", ["no animation", "no animations", "no motion", "without animation", "without animations", "turn off animation", "turn off animations", "animations off", "static"]],
  ["fade", ["fade", "fade in", "fades in", "subtle animation", "subtle animations", "animate", "animated", "add animation", "some animation"]],
  ["rise", ["rise", "rise in", "float up", "slide up"]],
  ["slide", ["slide", "slide in"]],
  ["scale", ["zoom in", "scale in", "pop in"]],
  ["stagger", ["stagger", "staggered", "cascade"]],
  ["cinematic", ["cinematic motion", "cinematic animation", "cinematic reveal"]],
  ["hover-lift", ["hover lift", "lift on hover", "lifting cards"]],
  ["hover-glow", ["hover glow", "glow on hover", "glow"]],
  ["underline", ["underline links", "animated underline", "underline on hover"]],
];
const SECTION_WORDS: Record<string, string[]> = { caseStudy: ["case study", "case studies"], model3d: ["3d", "model"], repos: ["repos", "repositories", "github"], about: ["about", "bio"] };
const sectionNamed = (text: string, type: string) => [type, `${type}s`, ...(SECTION_WORDS[type] ?? [])].some((w) => containsPhrase(text, w));
function strip(text: string, phrase: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `.replace(` ${phrase} `, " ").trim();
}
/**
 * Reads a design wish without a model: a direction ("make it brutalist"), a motion ("no animations"), a profession
 * ("for a photographer") and layouts of named sections ("projects as a card grid"). `needsAi` is true only when there
 * is text and none of it was understood.
 */
export function interpretWishes(doc: PortfolioDoc, wishes: string | undefined): InterpretedWishes {
  const none: InterpretedWishes = { choice: {}, layouts: [], understood: false, needsAi: false };
  const text = (wishes ?? "").trim();
  if (!text) return none;
  const choice: DesignChoice = {};
  let rest = text;
  // Motion first, and its words removed, so "cinematic animation" is not read as the cinematic direction.
  let best: { id: string; phrase: string } | undefined;
  for (const [id, phrases] of MOTION_WORDS) for (const p of phrases) if (containsPhrase(rest, p) && (!best || p.length > best.phrase.length)) best = { id, phrase: p };
  if (best && getMotion(best.id)) {
    choice.motion = best.id;
    rest = strip(rest, best.phrase);
  }
  const dir = directionByKeyword(rest);
  if (dir) choice.direction = dir.id;
  const prof = professionByKeyword(rest);
  if (prof) choice.profession = prof.id;
  const layouts: LayoutWish[] = [];
  for (const b of doc.blocks) {
    if (!b.visible || !skillForSection(b.type) || !sectionNamed(text, b.type)) continue;
    const req = detectLayoutRequest(b.type, text);
    if (req) layouts.push({ blockId: b.id, section: b.type, variantId: req.variantId });
  }
  const understood = !!(choice.direction || choice.motion || choice.profession || layouts.length);
  return { choice, layouts, understood, needsAi: !understood };
}
/**
 * Reads a model's reply to the director prompt. Only ids in the registry are kept; everything else, including any
 * other field and any text, is dropped. Returns an empty choice for a reply that cannot be used, and the caller falls
 * back to the deterministic plan.
 */
export function parseChoice(raw: unknown): DesignChoice {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: DesignChoice = {};
  if (getDirection(r.direction)) out.direction = r.direction as string;
  if (getMotion(r.motion)) out.motion = r.motion as string;
  if (getProfession(r.profession)) out.profession = r.profession as string;
  return out;
}
/** The direction a profession suits best, or undefined when the profession is not known. */
export function recommendDirection(professionId: string | undefined): string | undefined {
  const p = getProfession(professionId);
  return p?.config.directions.find((d) => getDirection(d));
}
/** The directions worth offering for a profession, best first. */
export function recommendedDirections(professionId: string | undefined): string[] {
  return (getProfession(professionId)?.config.directions ?? []).filter((d) => !!getDirection(d));
}
const nonEmpty = (v: unknown): boolean => (typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.some(nonEmpty) : v && typeof v === "object" ? Object.values(v).some(nonEmpty) : typeof v === "number");
/** A section has content when anything in its data is filled. The layout setting of the hero does not count. */
export const hasContent = (b: Pick<Block, "data">): boolean => Object.entries(b.data ?? {}).some(([k, v]) => k !== "layout" && k !== "columns" && nonEmpty(v));
export interface LayoutChange { blockId: string; section: string; from: string | null; to: string | null }
export interface DesignPlan {
  /** The portfolio with the plan applied. Its content is the same as the input's. */
  doc: PortfolioDoc;
  changed: boolean;
  direction: string | null;
  motion: string | null;
  profession: DetectedProfession | null;
  /** What was decided, in plain sentences with no portfolio content. */
  notes: string[];
  /** Sections the person may want to add. Never added for them. */
  suggestions: string[];
  layouts: LayoutChange[];
  /** Sections whose layout the person chose, so the plan left it alone. */
  pinnedBlockIds: string[];
  findings: Finding[];
}
export interface PlanOptions {
  choice?: DesignChoice;
  layouts?: LayoutWish[];
  /** The profession was named by the person (saved on the portfolio). Otherwise it is only read from the portfolio. */
  saveProfession?: boolean;
}
type Background = BlockDesign["background"];
const strong = (b: Background) => b === "accent" || b === "contrast";
/** Backgrounds for the visible sections in order, from a rhythm pattern, then made to obey the page rules: few strong bands, none side by side, no two tints in a row. */
export function assignRhythm(types: readonly string[], patternId: string): Background[] {
  const pattern = rhythmPattern(patternId) ?? rhythmPattern("flat")!;
  const max = foundation<{ maxStrong: number }>("rhythm").maxStrong;
  let k = 0;
  const bg: Background[] = types.map((t) => (t === "hero" ? "plain" : t === "contact" ? pattern.contact : pattern.cycle[k++ % pattern.cycle.length]));
  for (let i = 1; i < bg.length; i++) if (strong(bg[i]) && strong(bg[i - 1])) bg[i - 1] = "tint";
  while (bg.filter(strong).length > max) bg[bg.findIndex(strong)] = "tint";
  for (let i = 1; i < bg.length; i++) if (bg[i] === "tint" && bg[i - 1] === "tint") bg[i] = "plain";
  return bg;
}
const CENTRED = new Set(["skills", "links", "testimonials", "achievements", "contact"]);
const shapeOf = (id: string | null) => (id ? compositionShapes().shapes[id] : undefined);
/** True when `id` would be the third arrangement of the same shape in a row. */
function repeatsShape(previous: (string | null)[], id: string): boolean {
  const shape = shapeOf(id);
  if (!shape) return false;
  const max = compositionShapes().maxSameShapeInRow;
  const tail = previous.slice(-max);
  return tail.length === max && tail.every((p) => shapeOf(p) === shape);
}
/**
 * The layout for one section the plan may choose for: the first candidate that fits the content, is not one the
 * direction avoids, and does not repeat an arrangement three times. Candidates come from the profession when the section
 * is one of its priorities, then the direction, then the profession, and the section's default is the last resort.
 */
export function chooseLayout(block: Block, ctx: { doc: PortfolioDoc; direction?: DirectionConfig; profession?: ProfessionConfig; previous: (string | null)[] }): string {
  const fallback = skillForSection(block.type)!.fallbackVariant!;
  const fromProfession = ctx.profession?.layouts[block.type];
  const fromDirection = ctx.direction?.layouts[block.type] ?? [];
  const priority = !!ctx.profession?.priorities.includes(block.type);
  const candidates = [...(priority && fromProfession ? [fromProfession] : []), ...fromDirection, ...(fromProfession ? [fromProfession] : [])];
  for (const id of new Set(candidates)) {
    if (!isLayoutOf(block.type, id) || ctx.direction?.avoid.layouts.includes(id)) continue;
    if (!layoutFits(id, block, { profile: ctx.doc.profile })) continue;
    if (repeatsShape(ctx.previous, id)) continue;
    return id;
  }
  return fallback;
}
const FALLBACK_TARGET = (kind: "email" | "link", targets: ReturnType<typeof ctaTargets>) => (kind === "email" ? targets.find((t) => t.value === "email") : targets.find((t) => t.value.startsWith("link:")));
const LABEL: Record<string, string> = { caseStudy: "Case study", model3d: "3D model", gallery: "Gallery", projects: "Projects", publications: "Publications", testimonials: "Testimonials", about: "About", experience: "Experience", education: "Education", skills: "Skills", achievements: "Achievements", repos: "Repositories", resources: "Resources", document: "Document", chart: "Chart", equipment: "Equipment", contact: "Contact", links: "Links", hero: "Hero", text: "Text" };
/**
 * Plans the look of the whole page. Pure and deterministic: the same portfolio and choices always give the same plan,
 * and planning a planned page changes nothing more.
 */
export function planDesign(doc: PortfolioDoc, options: PlanOptions = {}): DesignPlan {
  const notes: string[] = [];
  const suggestions: string[] = [];
  const choice = options.choice ?? {};
  const wished = new Map((options.layouts ?? []).map((w) => [w.blockId, w]));
  // Who the page is for.
  const detected: DetectedProfession | null = choice.profession && getProfession(choice.profession) ? { id: choice.profession, source: "chosen" } : detectProfession(doc);
  const profession = detected ? getProfession(detected.id) : undefined;
  // Which direction. The person's choice, then the page's current one, then the profession's best.
  const directionId = choice.direction && getDirection(choice.direction) ? choice.direction : getDirection(doc.theme.direction) ? doc.theme.direction : recommendDirection(detected?.id);
  const direction = getDirection(directionId);
  const cfg = direction?.config;
  if (!direction && !options.layouts?.length && !choice.motion) notes.push("No direction or profession is set, so only the rhythm of the page was tuned. Choose a direction or a profession for a fuller plan.");
  // Theme tokens. The person's theme, accent and mode stay unless the direction cannot be drawn well with them.
  const theme: ThemeSettings = { ...doc.theme };
  if (direction && cfg) {
    if (choice.direction || doc.theme.direction !== direction.id) notes.push(`Direction: ${direction.name}.`);
    theme.direction = direction.id;
    if (!cfg.themes.includes(theme.id)) { notes.push(`Theme changed to ${cfg.themes[0]}, which ${direction.name} needs.`); theme.id = cfg.themes[0]; }
    if (cfg.avoid.accents.includes(theme.accent)) { theme.accent = cfg.accents[0] as ThemeSettings["accent"]; notes.push(`Accent changed to ${theme.accent}, because ${direction.name} does not suit the old one.`); }
    if (cfg.avoid.modes.includes(theme.mode)) { theme.mode = cfg.modes[0]; notes.push(`Mode changed to ${theme.mode}, because ${direction.name} is drawn in ${theme.mode} only.`); }
  }
  // Motion. A preset the person asked for wins. A saved one stays unless the direction cannot use it.
  if (choice.motion && getMotion(choice.motion)) {
    theme.motion = choice.motion;
    notes.push(`Motion: ${getMotion(choice.motion)!.name}.`);
  } else if (theme.motion && (!getMotion(theme.motion) || cfg?.avoid.motion.includes(theme.motion))) {
    delete theme.motion;
    notes.push(`The saved motion does not suit ${direction?.name ?? "this direction"}, so its own motion is used.`);
  }
  const visible = doc.blocks.filter((b) => b.visible);
  const level = cfg ? densityLevel(cfg.density) : undefined;
  const backgrounds = assignRhythm(visible.map((b) => b.type), cfg?.rhythm ?? "alternate");
  const targets = ctaTargets(doc.profile);
  const previous: (string | null)[] = [];
  const layouts: LayoutChange[] = [];
  const pinnedBlockIds: string[] = [];
  const designs = new Map<string, BlockDesign | undefined>();
  visible.forEach((block, i) => {
    const before = designOf(block);
    const d: BlockDesign = { ...before };
    delete d.variant;
    delete d.auto;
    d.background = backgrounds[i];
    if (cfg && level) {
      d.spacing = block.type === "hero" ? (cfg.density === "compact" ? "regular" : "roomy") : block.type === "contact" ? (cfg.density === "compact" ? "regular" : "roomy") : level.spacing;
      d.cardSize = cfg.cardSize;
      d.align = cfg.align === "center" && CENTRED.has(block.type) ? "center" : "left";
      d.buttonStyle = cfg.button.style;
      d.buttonShape = cfg.button.shape;
    }
    // A button that leads to the person's own email or link, in the profession's words. Only where none exists.
    if (block.type === "contact" && profession && !before.cta) {
      const target = profession.config.cta.targets.map((k) => FALLBACK_TARGET(k, targets)).find(Boolean);
      if (target) d.cta = { label: profession.config.cta.label, target: target.value };
    }
    // Layout. A layout the person fixed stays. The section they named in words gets that layout and is then theirs.
    const pinned = pinnedLayoutId(block);
    const wish = wished.get(block.id);
    const fallback = skillForSection(block.type)?.fallbackVariant ?? null;
    const layoutKnown = !!fallback;
    let effective: string | null = layoutKnown ? currentLayoutId(block) : null;
    let variant: string | undefined;
    let auto = false;
    if (wish) {
      effective = wish.variantId ?? fallback;
      variant = wish.variantId && wish.variantId !== fallback ? wish.variantId : undefined;
    } else if (pinned) {
      effective = pinned;
      variant = isPinned(block) ? pinned : undefined;
      pinnedBlockIds.push(block.id);
    } else if (layoutKnown && (direction || profession)) {
      const id = chooseLayout(block, { doc, direction: cfg, profession: profession?.config, previous });
      effective = id;
      variant = id !== fallback ? id : undefined;
      auto = !!variant;
    } else if (layoutKnown && isLayoutOf(block.type, block.design?.variant)) {
      variant = block.design!.variant;
      auto = block.design?.auto === true;
    }
    if (layoutKnown) previous.push(effective);
    let next = restrictToLayout(d, effective);
    if (variant) next = { ...next, variant, ...(auto ? { auto: true as const } : {}) };
    designs.set(block.id, sameDesign({ design: next }, {}) ? undefined : next);
    if (layoutKnown && !wish && !pinned) {
      const from = currentLayoutId(block);
      if (from !== effective) layouts.push({ blockId: block.id, section: block.type, from, to: effective });
    }
    if (wish) layouts.push({ blockId: block.id, section: block.type, from: currentLayoutId(block), to: effective });
  });
  // When a section the profession leans on has nothing in it, the section named as its alternative gets more room. Nothing is added.
  if (profession) {
    for (const key of profession.config.priorities) {
      const alt = profession.config.fallbacks[key];
      if (!alt) continue;
      const primary = visible.find((b) => b.type === key);
      const other = visible.find((b) => b.type === alt);
      if ((!primary || !hasContent(primary)) && other && hasContent(other)) {
        const cur = designs.get(other.id) ?? { ...designOf(other) };
        designs.set(other.id, { ...cur, spacing: "roomy" });
        notes.push(`${LABEL[alt] ?? alt} has more room, because ${(LABEL[key] ?? key).toLowerCase()} is empty.`);
      }
    }
    const present = new Set(doc.blocks.map((b) => b.type));
    for (const t of profession.config.sections) if (!present.has(t)) suggestions.push(`${LABEL[t] ?? t}: a ${profession.name.toLowerCase()} page often has one. Add it when you have something to show.`);
    for (const key of profession.config.priorities) {
      const b = doc.blocks.find((x) => x.type === key);
      if (b && b.visible && !hasContent(b)) suggestions.push(`${LABEL[key] ?? key} is empty. It matters most for a ${profession.name.toLowerCase()}.`);
    }
  }
  if (pinnedBlockIds.length) notes.push(`${pinnedBlockIds.length === 1 ? "One layout you chose was" : `${pinnedBlockIds.length} layouts you chose were`} kept.`);
  const next: PortfolioDoc = {
    ...doc,
    theme,
    ...(options.saveProfession && choice.profession && getProfession(choice.profession) ? { profession: choice.profession } : {}),
    blocks: doc.blocks.map((b) => {
      if (!designs.has(b.id)) return b;
      const design = designs.get(b.id);
      const { design: _d, ...rest } = b;
      void _d;
      return design ? { ...rest, design } : rest;
    }),
  };
  const changed = JSON.stringify([doc.theme, doc.profession, doc.blocks.map((b) => b.design)]) !== JSON.stringify([next.theme, next.profession, next.blocks.map((b) => b.design)]);
  if (!changed) notes.push("The page already matches this plan.");
  return {
    doc: next, changed, direction: direction?.id ?? null, motion: theme.motion ?? cfg?.motion ?? null,
    profession: detected, notes, suggestions, layouts, pinnedBlockIds, findings: reviewDesign(doc, next, options.layouts ?? []),
  };
}
/** Everything a menu needs: the directions and motions with their one-line descriptions. */
export const DIRECTION_MENU = DIRECTIONS.map((d) => ({ id: d.id, name: d.name, description: d.description }));
export const MOTION_MENU = MOTIONS.map((m) => ({ id: m.id, name: m.name, description: m.description }));
