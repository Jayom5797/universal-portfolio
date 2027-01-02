import { getBlockDefinition, type Field } from "@/blocks/definitions";
import { createBlock, parseDoc } from "@/lib/doc";
import { hasItems } from "@/lib/ai/completeness";
import { presetMap } from "@/lib/presets";
import type { AssetRef, Block, PortfolioDoc } from "@/lib/schema";
import { isLayoutOf, layoutChoices, restrictToLayout, withLayout } from "@/lib/skills/design-apply";
import type { AiOp, OpOutcome } from "@/lib/ai/protocol";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface OpContext {
  /** Files the model may place: uploaded by this user (u/<id>/...) or bundled samples. Keyed by S3 key. */
  assets: Map<string, AssetRef & { kind?: string }>;
  /** Maps ids the model invented for facets added in this batch to their real ids. */
  aliases: Map<string, string>;
}

export type ApplyResult = { doc: PortfolioDoc; outcome: OpOutcome };

const PROFILE_KEYS = new Set(["name", "headline", "bio", "location", "email", "links", "avatar"]);

function label(b: Block) {
  return b.title || getBlockDefinition(b.type)?.label || b.type;
}

function fail(doc: PortfolioDoc, op: AiOp, message: string): ApplyResult {
  return { doc, outcome: { op: op.op, ok: false, message } };
}

/** Every asset reference in data must be a file this user may use; anything else becomes null. */
function sanitizeAssets(value: unknown, ctx: OpContext, dropped: string[]): unknown {
  if (Array.isArray(value)) return value.map((v) => sanitizeAssets(v, ctx, dropped));
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.key === "string" && ("mime" in o || "name" in o || Object.keys(o).length <= 4)) {
      const known = ctx.assets.get(o.key);
      if (!known) { dropped.push(o.key); return null; }
      return { key: known.key, name: known.name, mime: known.mime, size: known.size };
    }
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, sanitizeAssets(v, ctx, dropped)]));
  }
  return value;
}

const WORK_SAMPLE = new Set(["model3d", "gallery", "document", "caseStudy", "repos", "chart", "resources", "publications", "testimonials"]);

/** Facet types a portfolio needs only once; a second "add" merges into the first. */
const SINGLE_INSTANCE = new Set(["hero", "about", "skills", "experience", "education", "achievements", "equipment", "contact"]);

function mergeInto(doc: PortfolioDoc, target: Block, data: Record<string, unknown>, op: AiOp): ApplyResult {
  const cur = target.data as Record<string, any>;
  const next: Record<string, unknown> = { ...cur };
  let added = 0;
  for (const listKey of ["items", "groups"]) {
    const incoming = Array.isArray((data as any)[listKey]) ? ((data as any)[listKey] as unknown[]) : [];
    if (!incoming.length) continue;
    const have = Array.isArray(cur[listKey]) ? [...cur[listKey]] : [];
    if (listKey === "groups") {
      // Skills: merge items into a group with the same name, or add the group.
      for (const g of incoming as { name?: string; items?: string[] }[]) {
        const i = have.findIndex((h: any) => String(h.name ?? "").toLowerCase() === String(g.name ?? "").toLowerCase());
        if (i >= 0) {
          const items = new Set<string>(have[i].items ?? []);
          for (const it of g.items ?? []) if (!items.has(it)) { items.add(it); added++; }
          have[i] = { ...have[i], items: [...items] };
        } else { have.push(g); added += g.items?.length ?? 0; }
      }
    } else {
      const keys = new Set(have.map(entryKey));
      for (const it of incoming) if (!keys.has(entryKey(it))) { have.push(it); keys.add(entryKey(it)); added++; }
    }
    next[listKey] = have;
  }
  if (!added) return fail(doc, op, `Not added: ${label(target)} already has this content`);
  return commit(doc, { ...doc, blocks: doc.blocks.map((b) => (b.id === target.id ? { ...b, data: next } : b)) }, op, `Added ${added} entr${added === 1 ? "y" : "ies"} to ${label(target)}`);
}

/** A normalised key for a list entry: its first meaningful text fields. */
function entryKey(x: unknown): string {
  if (typeof x === "string") return x.trim().toLowerCase();
  if (!x || typeof x !== "object") return "";
  const o = x as Record<string, unknown>;
  return ["title", "role", "org", "degree", "institution", "name", "label", "quote"]
    .map((k) => (typeof o[k] === "string" ? (o[k] as string).trim().toLowerCase() : ""))
    .filter(Boolean).join("|");
}

/**
 * An added facet duplicates an existing one when a facet of the same type already holds every entry it
 * brings (models sometimes re-add facts that were added on an earlier turn). Text facets compare bodies.
 */
function duplicateOf(doc: PortfolioDoc, type: string, data: Record<string, unknown> | undefined): Block | undefined {
  if (!data) return undefined;
  const entries = (d: Record<string, unknown>): string[] => {
    if (Array.isArray(d.items)) return d.items.map(entryKey).filter(Boolean);
    if (Array.isArray(d.groups)) return d.groups.flatMap((g) => (Array.isArray((g as any).items) ? (g as any).items.map(entryKey) : [])).filter(Boolean);
    if (typeof d.body === "string") return d.body.trim() ? [d.body.trim().toLowerCase()] : [];
    return [];
  };
  const incoming = entries(data);
  if (!incoming.length) return undefined;
  return doc.blocks.find((b) => {
    if (b.type !== type) return false;
    const have = new Set(entries(b.data as Record<string, unknown>));
    return incoming.every((k) => have.has(k));
  });
}

function resolveId(doc: PortfolioDoc, ctx: OpContext, id?: string): Block | undefined {
  if (!id) return undefined;
  const real = ctx.aliases.get(id) ?? id;
  return doc.blocks.find((b) => b.id === real);
}

function fieldAt(fields: Field[], path: string[]): Field | undefined {
  const [head, ...rest] = path;
  const f = fields.find((x) => x.name === head);
  if (!f) return undefined;
  if (!rest.length) return f;
  if (f.kind === "list" && /^\d+$/.test(rest[0])) return rest.length === 1 ? f : fieldAt(f.fields, rest.slice(1));
  return undefined;
}

function setAtPath(data: any, path: string[], value: unknown): any {
  const [head, ...rest] = path;
  const copy = Array.isArray(data) ? [...data] : { ...(data ?? {}) };
  if (!rest.length) { copy[head] = value; return copy; }
  const nextKey = rest[0];
  const child = copy[head] ?? (/^\d+$/.test(nextKey) ? [] : {});
  copy[head] = setAtPath(child, rest, value);
  return copy;
}

function assetKindOf(a: AssetRef & { kind?: string }): string {
  if (a.kind && a.kind !== "resume") return a.kind;
  if (/^model\//.test(a.mime) || /\.(glb|stl)$/i.test(a.name)) return "model";
  if (a.mime === "application/pdf") return "document";
  if (/^image\//.test(a.mime)) return "image";
  return "unknown";
}

function insertIndex(doc: PortfolioDoc, op: AiOp, ctx: OpContext): number {
  if (typeof op.position === "number") return Math.min(op.position, doc.blocks.length);
  const after = resolveId(doc, ctx, op.afterFacetId);
  if (after) return doc.blocks.indexOf(after) + 1;
  const before = resolveId(doc, ctx, op.beforeFacetId);
  if (before) return doc.blocks.indexOf(before);
  // Default: before a trailing contact facet, so contact stays last.
  const last = doc.blocks[doc.blocks.length - 1];
  return last?.type === "contact" ? doc.blocks.length - 1 : doc.blocks.length;
}

/** Validates the whole document after a change; on failure the change is discarded. */
function commit(before: PortfolioDoc, next: PortfolioDoc, op: AiOp, message: string): ApplyResult {
  const parsed = parseDoc(next);
  if (!parsed.ok) return fail(before, op, `Not applied: ${parsed.error}`);
  return { doc: parsed.doc, outcome: { op: op.op, ok: true, message } };
}

/**
 * Applies one document operation. Operations that leave the document (import_github, publish,
 * unpublish, undo) are run by the caller and are rejected here.
 */
export function applyDocOp(doc: PortfolioDoc, op: AiOp, ctx: OpContext): ApplyResult {
  switch (op.op) {
    case "set_profile": {
      if (!op.profile) return fail(doc, op, "No profile fields given.");
      const dropped: string[] = [];
      const patch = Object.fromEntries(Object.entries(op.profile).filter(([k]) => PROFILE_KEYS.has(k)).map(([k, v]) => [k, k === "avatar" ? sanitizeAssets(v, ctx, dropped) : v]));
      if (!Object.keys(patch).length) return fail(doc, op, "None of the fields are profile fields.");
      const r = commit(doc, { ...doc, profile: { ...doc.profile, ...patch } as PortfolioDoc["profile"] }, op, op.summary || `Updated profile: ${Object.keys(patch).join(", ")}`);
      if (dropped.length && r.outcome.ok) r.outcome.message += " (an unknown file reference was ignored)";
      return r;
    }
    case "set_theme": {
      if (!op.theme || !Object.keys(op.theme).length) return fail(doc, op, "No theme settings given.");
      return commit(doc, { ...doc, theme: { ...doc.theme, ...op.theme } }, op, op.summary || `Theme set to ${[op.theme.id ?? doc.theme.id, op.theme.mode ?? doc.theme.mode, op.theme.accent ?? doc.theme.accent].join(" · ")}`);
    }
    case "apply_template": {
      const preset = op.presetId ? presetMap[op.presetId] : undefined;
      if (!preset) return fail(doc, op, `Unknown template "${op.presetId ?? ""}".`);
      const remaining = [...doc.blocks];
      const ordered: Block[] = [];
      // On a portfolio with content, do not add empty work-sample facets the person may have nothing for.
      const hasContent = doc.blocks.filter((b) => b.type !== "hero" && b.type !== "contact" && hasItems(b)).length >= 2;
      const usedTypes = new Set<string>();
      for (const s of preset.sections) {
        // The sample presets repeat some types with demo titles ("Bracket model (STL)"); a real portfolio gets one of each.
        if (usedTypes.has(s.type)) continue;
        usedTypes.add(s.type);
        const i = remaining.findIndex((b) => b.type === s.type);
        if (i >= 0) ordered.push(remaining.splice(i, 1)[0]);
        else if (!hasContent || !WORK_SAMPLE.has(s.type)) ordered.push(createBlock(s.type, s.title));
      }
      // Facets the template does not use are kept, before the contact facet.
      const contactAt = ordered.findIndex((b) => b.type === "contact");
      if (contactAt >= 0) ordered.splice(contactAt, 0, ...remaining); else ordered.push(...remaining);
      return commit(doc, { ...doc, presetId: preset.id, theme: preset.theme, blocks: ordered }, op, op.summary || `Applied the ${preset.name} template (existing content kept)`);
    }
    case "add_facet": {
      const def = op.facetType ? getBlockDefinition(op.facetType) : undefined;
      if (!def) return fail(doc, op, `Unknown facet type "${op.facetType ?? ""}".`);
      const dropped: string[] = [];
      const data = op.data ? (sanitizeAssets(op.data, ctx, dropped) as Record<string, unknown>) : undefined;
      const dup = duplicateOf(doc, def.type, data);
      if (dup) return fail(doc, op, `Not added: ${label(dup)} already has this content`);
      const single = SINGLE_INSTANCE.has(def.type) ? doc.blocks.find((b) => b.type === def.type) : undefined;
      if (single && data) return mergeInto(doc, single, data, op);
      const block = createBlock(def.type, op.title, data);
      if (op.visible === false) block.visible = false;
      const blocks = [...doc.blocks];
      blocks.splice(insertIndex(doc, op, ctx), 0, block);
      const r = commit(doc, { ...doc, blocks }, op, op.summary || `Added ${block.title || def.label}`);
      if (r.outcome.ok && op.facetId) ctx.aliases.set(op.facetId, block.id);
      if (dropped.length && r.outcome.ok) r.outcome.message += " (an unknown file reference was left empty)";
      return r;
    }
    case "update_facet": {
      const target = resolveId(doc, ctx, op.facetId);
      if (!target) return fail(doc, op, `No facet with id "${op.facetId ?? ""}".`);
      const dropped: string[] = [];
      const data = op.data ? { ...target.data, ...(sanitizeAssets(op.data, ctx, dropped) as Record<string, unknown>) } : target.data;
      const next: Block = { ...target, data, title: op.title ?? target.title, visible: op.visible ?? target.visible };
      const what = [op.data ? "content" : "", op.title !== undefined ? "heading" : "", op.visible !== undefined ? (op.visible ? "shown" : "hidden") : ""].filter(Boolean).join(", ");
      return commit(doc, { ...doc, blocks: doc.blocks.map((b) => (b.id === target.id ? next : b)) }, op, op.summary || `Updated ${label(target)}${what ? ` (${what})` : ""}`);
    }
    case "move_facet": {
      const target = resolveId(doc, ctx, op.facetId);
      if (!target) return fail(doc, op, `No facet with id "${op.facetId ?? ""}".`);
      const rest = doc.blocks.filter((b) => b.id !== target.id);
      const tmp = { ...doc, blocks: rest };
      let at = rest.length;
      if (typeof op.position === "number") at = Math.min(op.position, rest.length);
      else if (resolveId(tmp, ctx, op.afterFacetId)) at = rest.indexOf(resolveId(tmp, ctx, op.afterFacetId)!) + 1;
      else if (resolveId(tmp, ctx, op.beforeFacetId)) at = rest.indexOf(resolveId(tmp, ctx, op.beforeFacetId)!);
      else return fail(doc, op, "Say where to move it (a position or another facet).");
      rest.splice(at, 0, target);
      return commit(doc, { ...doc, blocks: rest }, op, op.summary || `Moved ${label(target)} to position ${at + 1}`);
    }
    case "set_layout": {
      const target = resolveId(doc, ctx, op.facetId);
      if (!target) return fail(doc, op, `No facet with id "${op.facetId ?? ""}".`);
      // Only a layout registered for this kind of facet is accepted, so an invented or misspelled id changes nothing.
      if (!isLayoutOf(target.type, op.layout)) return fail(doc, op, `"${String(op.layout ?? "").slice(0, 40)}" is not a layout of ${label(target)}.`);
      const design = withLayout(target, op.layout);
      const next = design ? { ...restrictToLayout(design, op.layout), variant: op.layout } : design;
      const name = layoutChoices(target.type).find((c) => c.id === op.layout)?.name ?? op.layout;
      return commit(doc, { ...doc, blocks: doc.blocks.map((b) => (b.id === target.id ? { ...b, design: next } : b)) }, op, op.summary || `Set the layout of ${label(target)} to ${name}`);
    }
    case "remove_facet": {
      const target = resolveId(doc, ctx, op.facetId);
      if (!target) return fail(doc, op, `No facet with id "${op.facetId ?? ""}".`);
      return commit(doc, { ...doc, blocks: doc.blocks.filter((b) => b.id !== target.id) }, op, op.summary || `Removed ${label(target)}`);
    }
    case "attach_asset": {
      const target = resolveId(doc, ctx, op.facetId);
      if (!target) return fail(doc, op, `No facet with id "${op.facetId ?? ""}".`);
      const asset = op.assetKey ? ctx.assets.get(op.assetKey) : undefined;
      if (!asset) return fail(doc, op, "That file is not one of your uploads.");
      const path = (op.field ?? "").split(".").filter(Boolean);
      const def = getBlockDefinition(target.type)!;
      const field = fieldAt(def.fields, path);
      if (!field || field.kind !== "asset") return fail(doc, op, `"${op.field ?? ""}" is not a file field of ${label(target)}.`);
      const kind = assetKindOf(asset);
      if (kind !== field.accept) {
        // A 3D model or PDF aimed at a field that cannot hold it (e.g. a project's image): place it in its own
        // facet next to the target, titled after the item it belongs to, instead of failing.
        const holder = kind === "model" ? { type: "model3d", field: "model" } : kind === "document" ? { type: "document", field: "file" } : null;
        if (!holder) return fail(doc, op, `${asset.name} is not a valid ${field.accept} for ${field.label}.`);
        const itemIndex = path.length >= 2 && /^\d+$/.test(path[1]) ? Number(path[1]) : -1;
        const item = itemIndex >= 0 ? ((target.data as any)[path[0]]?.[itemIndex] ?? {}) : {};
        const name: string = item.title || item.name || target.title || "";
        const ref = { key: asset.key, name: asset.name, mime: asset.mime, size: asset.size };
        const empty = doc.blocks.find((b) => b.type === holder.type && !(b.data as any)[holder.field]?.key);
        let next: PortfolioDoc;
        if (empty) {
          next = { ...doc, blocks: doc.blocks.map((b) => (b.id === empty.id ? { ...b, title: name || b.title, data: { ...b.data, [holder.field]: ref } } : b)) };
        } else {
          const block = createBlock(holder.type, name || undefined, { [holder.field]: ref });
          const blocks = [...doc.blocks];
          blocks.splice(doc.blocks.indexOf(target) + 1, 0, block);
          next = { ...doc, blocks };
        }
        const where = kind === "model" ? "3D model facet" : "document facet";
        return commit(doc, next, op, `Placed ${asset.name} in a ${where}${name ? ` titled "${name}"` : ""} (${label(target)} cannot hold ${kind === "model" ? "3D models" : "PDFs"})`);
      }
      const ref = { key: asset.key, name: asset.name, mime: asset.mime, size: asset.size };
      return commit(doc, { ...doc, blocks: doc.blocks.map((b) => (b.id === target.id ? { ...b, data: setAtPath(b.data, path, ref) } : b)) }, op, op.summary || `Attached ${asset.name} to ${label(target)}`);
    }
    default:
      return fail(doc, op, `"${op.op}" is not a document change.`);
  }
}

/** Assets already referenced by the document count as known, so the model can move them between facets. */
export function contextFor(doc: PortfolioDoc, uploads: (AssetRef & { kind?: string })[]): OpContext {
  const assets = new Map<string, AssetRef & { kind?: string }>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.key === "string" && typeof o.mime === "string") assets.set(o.key, o as unknown as AssetRef);
      Object.values(o).forEach(walk);
    }
  };
  walk(doc.profile);
  doc.blocks.forEach((b) => walk(b.data));
  for (const u of uploads) assets.set(u.key, u);
  return { assets, aliases: new Map() };
}
