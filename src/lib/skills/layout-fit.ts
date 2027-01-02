import type { Block, Profile } from "@/lib/schema";
import { getVariant } from "./selector";
/**
 * Whether a layout suits the content a section actually has. The rules restate each layout's "when to use" line as
 * numbers (for example "three or more paragraphs"), so a design plan never picks a layout the content cannot fill. A
 * layout's default always fits. Pure: it reads the section's data and nothing else, and it never changes it.
 */
type Data = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): Data[] => (Array.isArray(v) ? v.filter((x): x is Data => !!x && typeof x === "object") : []);
/** An entry counts when any of its values has content. An empty row a person left in the editor is not content. */
const filled = (items: Data[]) => items.filter((i) => Object.values(i).some((v) => (typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.length > 0 : v != null && v !== false)));
const paragraphs = (body: unknown) => text(body).split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
const has = (v: unknown) => (typeof v === "string" ? v.trim() !== "" : v != null && typeof v === "object");
const distinct = (items: Data[], key: string) => new Set(items.map((i) => text(i[key]).toLowerCase()).filter(Boolean)).size;
const between = (n: number, lo: number, hi: number) => n >= lo && n <= hi;
export type FitContext = { profile?: Pick<Profile, "name" | "headline" | "bio" | "email" | "location" | "links" | "avatar"> };
type Rule = (data: Data, ctx: FitContext) => boolean;
const RULES: Record<string, Rule> = {
  "about.aside": (d) => paragraphs(d.body).length >= 2,
  "about.lead": (d) => paragraphs(d.body).length >= 3,
  "text.columns": (d) => paragraphs(d.body).length >= 4,
  "text.callout": (d) => between(paragraphs(d.body).length, 1, 3),
  "achievements.cards": (d) => between(filled(list(d.items)).length, 2, 8),
  "achievements.grouped": (d) => filled(list(d.items)).length >= 4 && distinct(list(d.items), "kind") >= 2,
  "achievements.list": (d) => filled(list(d.items)).length >= 3,
  "case-study.columns": (d) => has(d.context) && has(d.approach) && has(d.outcome),
  "case-study.narrative": (d) => has(d.context) && has(d.approach) && has(d.outcome),
  "chart.side": (d) => between(filled(list(d.kpis)).length, 2, 4),
  "chart.strip": (d) => filled(list(d.kpis)).length >= 3,
  "contact.banner": (d) => text(d.message).length <= 220,
  "contact.split": (d, c) => {
    const p = c.profile;
    const ways = p ? (p.email.trim() ? 1 : 0) + (p.location.trim() ? 1 : 0) + p.links.filter((l) => l.url).length : 0;
    return ways >= 3 || text(d.message).length > 220;
  },
  "document.card": (d) => has(d.file),
  "document.split": (d) => has(d.file) && text(d.description).length >= 80,
  "education.cards": (d) => between(filled(list(d.items)).length, 2, 6),
  "education.timeline": (d) => { const i = filled(list(d.items)); return i.length >= 3 && i.filter((x) => has(x.start) || has(x.end)).length >= 2; },
  "equipment.list": (d) => filled(list(d.items)).length >= 1,
  "equipment.table": (d) => filled(list(d.items)).length >= 6,
  "experience.cards": (d) => between(filled(list(d.items)).length, 2, 6),
  "experience.rows": (d) => { const i = filled(list(d.items)); return i.length >= 3 && i.filter((x) => has(x.start) || has(x.end)).length >= 2; },
  "gallery.lead": (d) => filled(list(d.items)).filter((i) => has(i.image)).length >= 3,
  "gallery.masonry": (d) => filled(list(d.items)).filter((i) => has(i.image)).length >= 2,
  "hero.centered": (_d, c) => !!c.profile && (c.profile.bio.trim().length <= 200 || !c.profile.avatar),
  "hero.statement": (_d, c) => !!c.profile && c.profile.name.trim().length > 0 && c.profile.name.trim().length <= 24 && c.profile.headline.trim().length > 0,
  "links.buttons": (d) => between(filled(list(d.items)).length, 3, 8),
  "links.list": (d) => filled(list(d.items)).length >= 2,
  "model3d.strip": (d) => filled(list(d.specs)).length >= 4,
  "model3d.stacked": (d) => has(d.model) || has(d.poster),
  "projects.alternating": (d) => { const i = filled(list(d.items)); return between(i.length, 2, 6) && i.filter((x) => has(x.image)).length >= 2; },
  "projects.featured": (d) => between(filled(list(d.items)).length, 2, 7),
  "publications.by-year": (d) => filled(list(d.items)).length >= 5 && distinct(list(d.items), "year") >= 2,
  "publications.cards": (d) => between(filled(list(d.items)).length, 2, 6),
  "repos.by-language": (d) => filled(list(d.items)).length >= 6 && distinct(list(d.items), "language") >= 2,
  "repos.list": (d) => filled(list(d.items)).some((i) => text(i.description).length >= 40),
  "resources.by-audience": (d) => filled(list(d.items)).length >= 5 && distinct(list(d.items), "audience") >= 2,
  "resources.list": (d) => filled(list(d.items)).length >= 4,
  "skills.cards": (d) => between(filled(list(d.groups)).length, 2, 6),
  "skills.rows": (d) => { const g = filled(list(d.groups)); return g.length >= 3 && g.every((x) => Array.isArray(x.items) && x.items.length >= 2); },
  "testimonials.lead": (d) => filled(list(d.items)).length >= 3,
  "testimonials.stacked": (d) => between(filled(list(d.items)).length, 1, 3),
};
/** True when the layout suits the section's content. A layout with no rule, such as a section's default, always fits. An unknown layout never fits. */
export function layoutFits(variantId: string, block: Pick<Block, "type" | "data">, ctx: FitContext = {}): boolean {
  const found = getVariant(variantId);
  if (!found || !found.skill.sections.includes(block.type)) return false;
  const rule = Object.hasOwn(RULES, variantId) ? RULES[variantId] : undefined;
  return rule ? rule(block.data ?? {}, ctx) : true;
}
/** The ids that have a content rule. A test compares it with the catalog so no non-default layout is left unchecked. */
export const RULE_IDS = Object.keys(RULES);
