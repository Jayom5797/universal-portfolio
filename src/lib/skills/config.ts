import type { BlockDesign, PortfolioDoc, ThemeId } from "@/lib/schema";
import { configs } from "./generated/config.generated";
/**
 * Typed, client-safe access to the configuration of the direction, profession, foundation and motion skills. It holds
 * no instruction text. Every lookup is by a registered id found with Object.hasOwn, so a value from a person or a model
 * can never reach a prototype property.
 */
type Level = "compact" | "balanced" | "spacious";
export interface DirectionConfig {
  themes: ThemeId[];
  accents: string[];
  modes: ("light" | "dark")[];
  density: Level;
  rhythm: string;
  align: "left" | "center";
  cardSize: BlockDesign["cardSize"];
  button: { style: BlockDesign["buttonStyle"]; shape: BlockDesign["buttonShape"] };
  image: string;
  motion: string;
  layouts: Record<string, string[]>;
  avoid: { layouts: string[]; accents: string[]; modes: ("light" | "dark")[]; motion: string[] };
  keywords: string[];
}
export interface ProfessionConfig {
  presetIds: string[];
  keywords: string[];
  sections: string[];
  priorities: string[];
  layouts: Record<string, string>;
  directions: string[];
  cta: { label: string; targets: ("email" | "link")[] };
  fallbacks: Record<string, string>;
}
export interface MotionConfig { entrance: string; stagger: boolean; hover: string; links: string; duration: string }
export interface RhythmPattern { cycle: BlockDesign["background"][]; contact: BlockDesign["background"] }
export interface Entry<C> { id: string; name: string; description: string; config: C }
type Raw = Record<string, { name: string; description: string; config: unknown }>;
const entries = <C,>(raw: Raw): Entry<C>[] => Object.entries(raw).map(([id, v]) => ({ id, name: v.name, description: v.description, config: v.config as C }));
export const DIRECTIONS: readonly Entry<DirectionConfig>[] = entries<DirectionConfig>(configs.directions as unknown as Raw);
export const PROFESSIONS: readonly Entry<ProfessionConfig>[] = entries<ProfessionConfig>(configs.professions as unknown as Raw);
export const MOTIONS: readonly Entry<MotionConfig>[] = entries<MotionConfig>(configs.motions as unknown as Raw);
const directionMap = new Map(DIRECTIONS.map((d) => [d.id, d]));
const professionMap = new Map(PROFESSIONS.map((p) => [p.id, p]));
const motionMap = new Map(MOTIONS.map((m) => [m.id, m]));
export const getDirection = (id: unknown) => (typeof id === "string" ? directionMap.get(id) : undefined);
export const getProfession = (id: unknown) => (typeof id === "string" ? professionMap.get(id) : undefined);
export const getMotion = (id: unknown) => (typeof id === "string" ? motionMap.get(id) : undefined);
const foundations = configs.foundations as unknown as Record<string, { config: unknown }>;
/** The configuration of one foundation skill (typography, color, spacing, ...). Throws for an id that does not exist: that is a build bug, not input. */
export function foundation<T = Record<string, unknown>>(id: string): T {
  if (!Object.hasOwn(foundations, id)) throw new Error(`No foundation skill "${id}"`);
  return foundations[id].config as T;
}
export const rhythmPattern = (id: string): RhythmPattern | undefined => {
  const p = foundation<{ patterns: Record<string, RhythmPattern> }>("rhythm").patterns;
  return Object.hasOwn(p, id) ? p[id] : undefined;
};
export const imageTreatment = (id: string) => {
  const t = foundation<{ treatments: Record<string, { filter: string; radius: string; frame: string }> }>("image-treatment").treatments;
  return Object.hasOwn(t, id) ? t[id] : undefined;
};
export const densityLevel = (level: Level) => foundation<{ levels: Record<Level, { spacing: BlockDesign["spacing"]; cardSize: BlockDesign["cardSize"] }> }>("density").levels[level];
/** Each layout's composition shape, so a page does not repeat the same arrangement too often. */
export const compositionShapes = () => foundation<{ maxSameShapeInRow: number; shapes: Record<string, string> }>("composition");
const normalize = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
/** Words a request names, for matching keywords as whole words or phrases. */
export function containsPhrase(text: string, phrase: string): boolean {
  return normalize(text).includes(normalize(phrase));
}
/** The entry whose longest keyword appears in the text, as whole words. The longest keyword wins, so "graphic designer" beats "designer". */
function byKeyword<C extends { keywords: string[] }>(list: readonly Entry<C>[], text: string): Entry<C> | undefined {
  let best: { e: Entry<C>; len: number } | undefined;
  for (const e of list) for (const k of e.config.keywords) if (containsPhrase(text, k) && (!best || k.length > best.len)) best = { e, len: k.length };
  return best?.e;
}
export const directionByKeyword = (text: string) => byKeyword(DIRECTIONS, text);
export const professionByKeyword = (text: string) => byKeyword(PROFESSIONS, text);
export interface DetectedProfession { id: string; source: "chosen" | "template" | "profile" }
/**
 * The person's profession: the one they chose, else the one their template stands for, else the longest profession
 * word in their headline and bio. Null when nothing says. Nothing is guessed from anything else.
 */
export function detectProfession(doc: Pick<PortfolioDoc, "profession" | "presetId" | "profile">): DetectedProfession | null {
  if (doc.profession && professionMap.has(doc.profession)) return { id: doc.profession, source: "chosen" };
  const byPreset = PROFESSIONS.find((p) => p.config.presetIds.includes(doc.presetId));
  if (byPreset) return { id: byPreset.id, source: "template" };
  const found = professionByKeyword(`${doc.profile.headline} ${doc.profile.bio}`);
  return found ? { id: found.id, source: "profile" } : null;
}
