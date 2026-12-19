import { getBlockDefinition } from "@/blocks/definitions";
import { type Block, type PortfolioDoc, SCHEMA_VERSION, newId, portfolioDoc } from "@/lib/schema";

export type DocResult = { ok: true; doc: PortfolioDoc } | { ok: false; error: string };

/** Upgrades older documents to the current schema. Add a case per version bump. */
export function migrateDoc(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const r = raw as { schemaVersion?: number };
  if (r.schemaVersion === undefined) return { ...r, schemaVersion: SCHEMA_VERSION };
  return r;
}

/**
 * Validates a whole document: the envelope, then each block's data against its registry schema.
 * Unknown block types are rejected rather than silently dropped, so no content disappears unnoticed.
 */
export function parseDoc(raw: unknown): DocResult {
  const env = portfolioDoc.safeParse(migrateDoc(raw));
  if (!env.success) return { ok: false, error: formatIssue(env.error.issues[0]) };
  const blocks: Block[] = [];
  for (const block of env.data.blocks) {
    const def = getBlockDefinition(block.type);
    if (!def) return { ok: false, error: `Unknown section type "${block.type}"` };
    const data = def.schema.safeParse(block.data);
    if (!data.success) return { ok: false, error: `${block.title || def.label}: ${formatIssue(data.error.issues[0])}` };
    blocks.push({ ...block, data: data.data });
  }
  return { ok: true, doc: { ...env.data, blocks } };
}

function formatIssue(issue: { path: PropertyKey[]; message: string } | undefined): string {
  if (!issue) return "Invalid content";
  const path = issue.path.filter((p) => typeof p === "string").join(" › ");
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function createBlock(type: string, title?: string, data?: Record<string, unknown>): Block {
  const def = getBlockDefinition(type);
  if (!def) throw new Error(`Unknown block type ${type}`);
  return { id: newId(), type, visible: true, title: title ?? def.defaultTitle, data: { ...def.defaults(), ...(data ?? {}) } };
}

/** Every uploaded-asset key referenced anywhere in the document (deep walk of block data and profile). */
export function collectAssetKeys(doc: PortfolioDoc): string[] {
  const keys = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.key === "string" && "mime" in o) keys.add(o.key);
      Object.values(o).forEach(walk);
    }
  };
  walk(doc.profile);
  doc.blocks.forEach((b) => walk(b.data));
  return [...keys];
}

export function isUploadedKey(key: string): boolean {
  return key.startsWith("u/");
}
