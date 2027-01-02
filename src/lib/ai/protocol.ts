import { z } from "zod";
import { accentIds, assetRef, themeIds } from "@/lib/schema";
import type { UsageRecord } from "@/lib/skills/token-budget";

/**
 * The contract between Prism AI and Prism Builder. The model proposes operations; the browser applies
 * them to the real portfolio document one by one and reports what actually happened.
 * Operations are flat (one object shape with optional fields) because models produce flat JSON more reliably.
 */
export const opNames = [
  "set_profile", // profile: partial profile fields
  "set_theme", // theme: { id?, mode?, accent? }
  "apply_template", // presetId: adds the template's missing facets in its order, sets its theme
  "add_facet", // facetType, title?, data, position? (index) or afterFacetId?
  "update_facet", // facetId, title?, data? (merged), visible?
  "move_facet", // facetId, position (target index) or afterFacetId / beforeFacetId
  "set_layout", // facetId, layout (a layout id of that facet's type)
  "remove_facet", // facetId (needs confirmation)
  "attach_asset", // facetId, field (path like "model" or "items.1.image"), assetKey
  "import_github", // username, facetId? (repos facet)
  "publish", // needs confirmation
  "unpublish", // needs confirmation
  "undo", // undo the previous Prism AI change
] as const;
export type OpName = (typeof opNames)[number];

export const aiOp = z.object({
  op: z.enum(opNames),
  facetId: z.string().max(64).optional(),
  facetType: z.string().max(40).optional(),
  title: z.string().max(120).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  visible: z.boolean().optional(),
  position: z.number().int().min(0).max(60).optional(),
  afterFacetId: z.string().max(64).optional(),
  beforeFacetId: z.string().max(64).optional(),
  profile: z.record(z.string(), z.unknown()).optional(),
  theme: z.object({ id: z.enum(themeIds).optional(), mode: z.enum(["light", "dark"]).optional(), accent: z.enum(accentIds).optional() }).optional(),
  presetId: z.string().max(40).optional(),
  /** For set_layout: the id of one of the facet type's layouts, for example "projects.featured". */
  layout: z.string().max(60).optional(),
  field: z.string().max(80).optional(),
  assetKey: z.string().max(300).optional(),
  username: z.string().max(40).optional(),
  /** One short line describing the change, shown to the user next to its result. */
  summary: z.string().max(160).optional(),
});
export type AiOp = z.infer<typeof aiOp>;

export const turnResult = z.object({
  reply: z.string().max(2000),
  profession: z.object({ primary: z.string().max(80), disciplines: z.array(z.string().max(60)).max(6) }).nullable().optional(),
  operations: z.array(aiOp).max(40).default([]),
  quickReplies: z.array(z.string().max(80)).max(5).default([]),
  templateSuggestions: z.array(z.object({
    presetId: z.string().max(40),
    themeId: z.enum(themeIds),
    mode: z.enum(["light", "dark"]).optional(),
    accent: z.enum(accentIds).optional(),
    reason: z.string().max(240),
  })).max(3).default([]),
  missing: z.array(z.object({ topic: z.string().max(60), question: z.string().max(200) })).max(6).default([]),
  phase: z.enum(["gathering", "ready_to_generate", "editing"]).optional(),
});
export type TurnResult = z.infer<typeof turnResult>;

export type InvalidOp = { op: string; message: string };

/** Shortens every string in a value so length limits never reject an otherwise usable answer. */
export function clampStrings(v: unknown, max = 4000): unknown {
  if (typeof v === "string") return v.length > max ? v.slice(0, max) : v;
  if (Array.isArray(v)) return v.map((x) => clampStrings(x, max));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clampStrings(x, max)]));
  return v;
}

/**
 * Turns whatever the model returned into a valid TurnResult. Each operation is checked on its own: one bad
 * field drops that operation (reported back as invalid), not the whole answer.
 */
/**
 * One question per turn: keeps the reply up to and including its first question mark and drops later
 * questions (and anything after them). Statements before the question are kept.
 */
export function oneQuestion(reply: string): string {
  const i = reply.indexOf("?");
  if (i < 0) return reply;
  const rest = reply.slice(i + 1);
  return rest.includes("?") ? reply.slice(0, i + 1).trim() : reply;
}

const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 3));
/** The question sentence of a reply (text after the last sentence end before the "?"), or "". */
export function questionOf(reply: string): string {
  const i = reply.lastIndexOf("?");
  if (i < 0) return "";
  const before = reply.slice(0, i);
  const start = Math.max(before.lastIndexOf(". "), before.lastIndexOf("! "), before.lastIndexOf("\n"));
  return reply.slice(start + 1, i + 1).trim();
}
export function similarQuestions(a: string, b: string): boolean {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return false;
  let both = 0;
  for (const w of A) if (B.has(w)) both++;
  return both / Math.min(A.size, B.size) >= 0.6;
}

/**
 * Stops the conversation from looping: if the reply's question repeats one asked in the last few assistant
 * turns, it is replaced by the first missing topic not asked before, or by a closing line.
 */
export function avoidRepeat(result: TurnResult, earlierQuestions: string[]): TurnResult {
  const q = questionOf(result.reply);
  if (!q || !earlierQuestions.some((e) => similarQuestions(q, e))) return result;
  const head = result.reply.slice(0, result.reply.lastIndexOf(q)).trim();
  const next = result.missing.find((m) => !earlierQuestions.some((e) => similarQuestions(m.question, e)) && !similarQuestions(m.question, q));
  const reply = next ? `${head} ${next.question}`.trim() : `${head} Your draft is ready. You can publish your Prism, keep editing here, or tell me what to change.`.trim();
  return { ...result, reply: oneQuestion(reply), quickReplies: next ? result.quickReplies.filter((x) => /skip/i.test(x)).concat(["Skip"]).slice(0, 1) : [] };
}

export function normalizeTurn(raw: unknown): { result: TurnResult; invalid: InvalidOp[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const invalid: InvalidOp[] = [];
  const ops: AiOp[] = [];
  for (const x of Array.isArray(o.operations) ? o.operations.slice(0, 40) : []) {
    const item = clampStrings(x, 4000) as Record<string, unknown>;
    if (item && typeof item.summary === "string") item.summary = item.summary.slice(0, 160);
    if (item && typeof item.title === "string") item.title = item.title.slice(0, 120);
    const r = aiOp.safeParse(item);
    if (r.success) ops.push(r.data);
    else invalid.push({ op: String((x as { op?: unknown })?.op ?? "unknown"), message: `Prism AI proposed a change that could not be used (${r.error.issues[0]?.path.join(".") || "format"}: ${r.error.issues[0]?.message ?? "invalid"})` });
  }
  const list = <T>(v: unknown, schema: z.ZodType<T>, n: number): T[] =>
    (Array.isArray(v) ? v : []).map((x) => schema.safeParse(clampStrings(x, 240))).filter((r) => r.success).map((r) => r.data as T).slice(0, n);
  const result: TurnResult = {
    reply: typeof o.reply === "string" && o.reply.trim() ? oneQuestion(o.reply.slice(0, 2000)) : "Here is what happened with your request.",
    profession: turnResult.shape.profession.safeParse(clampStrings(o.profession, 80)).data ?? null,
    operations: ops,
    quickReplies: (Array.isArray(o.quickReplies) ? o.quickReplies : []).filter((q): q is string => typeof q === "string" && !!q.trim()).map((q) => q.slice(0, 80)).slice(0, 5),
    templateSuggestions: list(o.templateSuggestions, turnResult.shape.templateSuggestions.unwrap().element, 3),
    missing: list(o.missing, turnResult.shape.missing.unwrap().element, 6),
    phase: turnResult.shape.phase.safeParse(o.phase).data,
  };
  if (!result.reply.includes("?") && result.missing.length && result.quickReplies.length) {
    result.reply = `${result.reply.trim()} ${result.missing[0].question.trim()}`.trim();
    result.reply = oneQuestion(result.reply);
  }
  return { result, invalid };
}

export const attachmentKinds = ["resume", "image", "model", "document", "dataset"] as const;
export const turnAttachment = z.object({
  kind: z.enum(attachmentKinds),
  name: z.string().max(200),
  /** Set for files stored in S3 (everything except datasets). */
  asset: assetRef.optional(),
  /** CSV or JSON text for datasets, read in the browser (max 100 kB). */
  text: z.string().max(100_000).optional(),
});
export type TurnAttachment = z.infer<typeof turnAttachment>;

export const opOutcome = z.object({ op: z.string().max(40), ok: z.boolean(), message: z.string().max(300) });
export type OpOutcome = z.infer<typeof opOutcome>;

export const chatMessage = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().max(6000),
  /** For assistant messages: what each operation actually did when applied. */
  outcomes: z.array(opOutcome).max(40).optional(),
  attachments: z.array(z.object({ kind: z.enum(attachmentKinds), name: z.string().max(200), asset: assetRef.optional() })).max(10).optional(),
  /** UI extras of an assistant turn, kept so they survive a reload. Not sent to the model. */
  ui: z.object({
    quickReplies: z.array(z.string().max(80)).max(5).optional(),
    templateSuggestions: turnResult.shape.templateSuggestions.optional(),
    missing: turnResult.shape.missing.optional(),
    pending: z.array(aiOp).max(10).optional(),
    profession: turnResult.shape.profession.optional(),
    error: z.boolean().optional(),
  }).optional(),
});
export type ChatMessage = z.infer<typeof chatMessage>;

export const turnRequest = z.object({
  doc: z.unknown(),
  messages: z.array(chatMessage).min(1).max(30),
  attachments: z.array(turnAttachment).max(8).default([]),
  published: z.boolean().default(false),
  selectedFacetId: z.string().max(64).nullable().optional(),
});
export type TurnRequest = z.infer<typeof turnRequest>;

/** Lines of the streamed answer (application/x-ndjson). */
export type TurnEvent =
  | { type: "status"; text: string }
  | { type: "reply"; text: string }
  | { type: "final"; result: TurnResult; invalid?: InvalidOp[]; model: string; usage?: UsageRecord }
  | { type: "error"; message: string; retryable: boolean };

/** Operations that wait for an explicit Confirm click before they run. */
export function needsConfirmation(op: AiOp): string | null {
  if (op.op === "remove_facet") return "Remove this facet and its content";
  if (op.op === "publish") return "Publish your Prism so anyone with the link can see it";
  if (op.op === "unpublish") return "Take your Prism Profile offline";
  if (op.op === "set_profile" && op.profile && ("email" in op.profile || "location" in op.profile)) return "Show these contact details publicly";
  return null;
}
