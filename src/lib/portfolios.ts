import { backend, friendlyError } from "@/lib/backend";
import { parseDoc } from "@/lib/doc";
import { RESERVED_SLUGS, type PortfolioDoc, slugSchema } from "@/lib/schema";
import { chatMessage, type ChatMessage } from "@/lib/ai/protocol";

export interface PortfolioRow {
  id: string;
  slug: string;
  title: string;
  draft: unknown;
  updated_at: string;
}

export interface PortfolioSummary extends PortfolioRow {
  published_at: string | null;
}

function fail(error: { code?: string; message?: string } | null): never {
  throw new Error(friendlyError(error));
}

export async function currentUser(): Promise<{ id: string; email: string; name?: string } | null> {
  const { data } = await backend().auth.getSession();
  const u = data?.session?.user as { id: string; email: string; name?: string } | undefined;
  return u ?? null;
}

export async function listPortfolios(): Promise<PortfolioSummary[]> {
  const db = backend();
  const { data, error } = await db.from("portfolios").select("id, slug, title, draft, updated_at").order("updated_at", { ascending: false });
  if (error) fail(error);
  const { data: pubs, error: e2 } = await db.from("published_portfolios").select("portfolio_id, published_at").eq("owner_id", (await currentUser())?.id ?? "");
  if (e2) fail(e2);
  const map = new Map((pubs ?? []).map((p: { portfolio_id: string; published_at: string }) => [p.portfolio_id, p.published_at]));
  return (data ?? []).map((r: PortfolioRow) => ({ ...r, published_at: map.get(r.id) ?? null }));
}

export function validateSlug(raw: string): { ok: true; slug: string } | { ok: false; error: string } {
  const r = slugSchema.safeParse(raw);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid address" };
  if (RESERVED_SLUGS.has(r.data)) return { ok: false, error: "That address is reserved. Choose another." };
  return { ok: true, slug: r.data };
}

export async function createPortfolio(slug: string, doc: PortfolioDoc): Promise<string> {
  const s = validateSlug(slug);
  if (!s.ok) throw new Error(s.error);
  const parsed = parseDoc(doc);
  if (!parsed.ok) throw new Error(parsed.error);
  const { data: taken } = await backend().from("published_portfolios").select("slug").eq("slug", s.slug).maybeSingle();
  if (taken) throw new Error("That address is already taken. Choose another.");
  const { data, error } = await backend().from("portfolios").insert({ slug: s.slug, title: parsed.doc.profile.name || s.slug, draft: parsed.doc }).select("id").single();
  if (error) fail(error);
  return (data as { id: string }).id;
}

export async function getPortfolio(id: string): Promise<{ row: PortfolioRow; doc: PortfolioDoc; publishedAt: string | null } | null> {
  const db = backend();
  const { data, error } = await db.from("portfolios").select("id, slug, title, draft, updated_at").eq("id", id).maybeSingle();
  if (error) fail(error);
  if (!data) return null;
  const row = data as PortfolioRow;
  const parsed = parseDoc(row.draft);
  if (!parsed.ok) throw new Error(`This draft could not be read: ${parsed.error}`);
  const { data: pub } = await db.from("published_portfolios").select("published_at").eq("portfolio_id", id).maybeSingle();
  return { row, doc: parsed.doc, publishedAt: (pub as { published_at: string } | null)?.published_at ?? null };
}

export async function saveDraft(id: string, doc: PortfolioDoc) {
  const { error } = await backend().from("portfolios").update({ draft: doc, title: doc.profile.name.slice(0, 120), updated_at: new Date().toISOString() }).eq("id", id);
  if (error) fail(error);
}

/** Publishing copies the validated draft into the public snapshot table. Later draft edits stay private until the next publish. */
export async function publishPortfolio(id: string, slug: string, doc: PortfolioDoc) {
  const parsed = parseDoc(doc);
  if (!parsed.ok) throw new Error(parsed.error);
  await saveDraft(id, parsed.doc);
  const { error } = await backend().from("published_portfolios").upsert({ slug, portfolio_id: id, snapshot: parsed.doc, published_at: new Date().toISOString() }, { onConflict: "slug" });
  if (error) fail(error);
}

export async function unpublishPortfolio(id: string) {
  const { error } = await backend().from("published_portfolios").delete().eq("portfolio_id", id);
  if (error) fail(error);
}

export async function deletePortfolio(id: string) {
  const { error } = await backend().from("portfolios").delete().eq("id", id);
  if (error) fail(error);
}

/** Prism AI conversation for one portfolio (owner-only by RLS). Invalid stored messages are dropped. */
export async function loadConversation(portfolioId: string): Promise<ChatMessage[]> {
  const { data, error } = await backend().from("ai_conversations").select("messages").eq("portfolio_id", portfolioId).maybeSingle();
  if (error) fail(error);
  const raw = (data as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw)) return [];
  return raw.map((m) => chatMessage.safeParse(m)).filter((r) => r.success).map((r) => r.data!).slice(-60);
}

export async function saveConversation(portfolioId: string, messages: ChatMessage[]) {
  const { error } = await backend().from("ai_conversations").upsert({ portfolio_id: portfolioId, messages: messages.slice(-60), updated_at: new Date().toISOString() }, { onConflict: "portfolio_id" });
  if (error) fail(error);
}

export async function recordAsset(ref: { key: string; name: string; mime: string; size: number }, kind: string) {
  const { error } = await backend().from("assets").insert({ s3_key: ref.key, kind, mime: ref.mime, size_bytes: ref.size, file_name: ref.name.slice(0, 200) });
  if (error) fail(error);
}
