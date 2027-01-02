import "server-only";
import { getAnySkill, getInstructionSections, getMainInstructions } from "./registry";
import { partText } from "./assemble.mjs";

/**
 * Loads instruction text for registered skills only. A skill is named by its id; the id is matched against the registry
 * and nothing else, so a value from a user or a model cannot select a file or a path. Shared skills (dependencies) are
 * resolved once each and come first. Only the sections a request needs are loaded, not the whole skill.
 */

export interface LoadedPart {
  id: string;
  /** "shared" skills are dependencies of the requested ones. */
  role: "skill" | "shared";
  text: string;
  chars: number;
}

export type LoadResult =
  | { ok: true; parts: LoadedPart[]; ids: string[]; chars: number }
  | { ok: false; reason: "unknown-skill" | "circular" | "empty"; problems: string[] };

/** Shortens and cleans a value before it appears in a message, so a long or odd id cannot flood a log line. */
const show = (v: unknown) => String(typeof v === "string" ? v : typeof v).replace(/[^\x20-\x7e]/g, "?").slice(0, 40);

/** The ids to load, each once, dependencies before the skills that need them. Fails on an id that is not registered. */
export function resolveOrder(ids: readonly unknown[]): { ok: true; order: string[] } | { ok: false; reason: "unknown-skill" | "circular"; problems: string[] } {
  const order: string[] = [];
  const done = new Set<string>();
  const open = new Set<string>();
  const problems: string[] = [];
  let circular = false;
  const visit = (raw: unknown) => {
    const skill = getAnySkill(raw);
    if (!skill) { problems.push(`"${show(raw)}" is not a registered skill`); return; }
    if (done.has(skill.id)) return;
    if (open.has(skill.id)) { circular = true; problems.push(`circular dependency at ${skill.id}`); return; }
    open.add(skill.id);
    for (const dep of skill.dependencies) visit(dep);
    open.delete(skill.id);
    done.add(skill.id);
    order.push(skill.id);
  };
  for (const id of ids) visit(id);
  if (problems.length) return { ok: false, reason: circular ? "circular" : "unknown-skill", problems };
  return { ok: true, order };
}

/**
 * Loads the model-facing sections of the given skills and of everything they depend on, without repeats.
 * `requested` ids are role "skill"; anything pulled in only as a dependency is "shared".
 */
export function loadSkillParts(requested: readonly unknown[]): LoadResult {
  if (requested.length === 0) return { ok: false, reason: "empty", problems: ["no skill was requested"] };
  const resolved = resolveOrder(requested);
  if (!resolved.ok) return resolved;
  const asked = new Set(requested.flatMap((r) => { const s = getAnySkill(r); return s ? [s.id] : []; }));
  const parts: LoadedPart[] = [];
  for (const id of resolved.order) {
    const skill = getAnySkill(id);
    const text = skill ? partText(id, skill.category, getInstructionSections(id) ?? []) : null;
    if (!skill) return { ok: false, reason: "unknown-skill", problems: [`${id} has no instructions to load`] };
    // Foundation and motion skills are enforced by code and have nothing to send, so a skill that depends on one loads without it.
    if (!text && (skill.category === "foundation" || skill.category === "motion")) continue;
    if (!text) return { ok: false, reason: "unknown-skill", problems: [`${id} has no instructions to load`] };
    parts.push({ id, role: asked.has(id) ? "skill" : "shared", text, chars: text.length });
  }
  return { ok: true, parts, ids: parts.map((p) => p.id), chars: parts.reduce((n, p) => n + p.chars, 0) };
}

/** The main skill's instructions: orchestration only. */
export function loadMain(): string {
  return getMainInstructions();
}
