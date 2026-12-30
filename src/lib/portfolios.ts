import { api } from "@/lib/api-client";
import { fetchUser } from "@/lib/auth-client";
import { parseDoc } from "@/lib/doc";
import type { PortfolioDoc } from "@/lib/schema";
import { validateSlug } from "@/lib/slug";
import { chatMessage, type ChatMessage } from "@/lib/ai/protocol";

export { validateSlug };

/**
 * Browser-side calls for the signed-in owner's portfolios. Each one goes to a route under /api/portfolios,
 * where the server checks the session and that the portfolio belongs to the caller.
 */

export interface PortfolioRow {
  id: string;
  slug: string;
  title: string;
  updated_at: string;
}

export interface PortfolioSummary extends PortfolioRow {
  published_at: string | null;
}

export const currentUser = fetchUser;

export async function listPortfolios(): Promise<PortfolioSummary[]> {
  return (await api<{ items: PortfolioSummary[] }>("/api/portfolios")).items;
}

export async function createPortfolio(slug: string, doc: PortfolioDoc): Promise<string> {
  const s = validateSlug(slug);
  if (!s.ok) throw new Error(s.error);
  const parsed = parseDoc(doc);
  if (!parsed.ok) throw new Error(parsed.error);
  return (await api<{ id: string }>("/api/portfolios", { method: "POST", body: { slug: s.slug, doc: parsed.doc } })).id;
}

export async function getPortfolio(id: string): Promise<{ row: PortfolioRow; doc: PortfolioDoc; publishedAt: string | null } | null> {
  let res: { row: PortfolioRow; doc: unknown; publishedAt: string | null };
  try {
    res = await api(`/api/portfolios/${encodeURIComponent(id)}`);
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
  const parsed = parseDoc(res.doc);
  if (!parsed.ok) throw new Error(`This draft could not be read: ${parsed.error}`);
  return { row: res.row, doc: parsed.doc, publishedAt: res.publishedAt };
}

export async function saveDraft(id: string, doc: PortfolioDoc): Promise<void> {
  await api(`/api/portfolios/${encodeURIComponent(id)}`, { method: "PUT", body: { doc } });
}

/** Publishing copies the validated draft into the public page. Later draft edits stay private until the next publish. */
export async function publishPortfolio(id: string, _slug: string, doc: PortfolioDoc): Promise<void> {
  const parsed = parseDoc(doc);
  if (!parsed.ok) throw new Error(parsed.error);
  await api(`/api/portfolios/${encodeURIComponent(id)}/publish`, { method: "POST", body: { doc: parsed.doc } });
}

export async function unpublishPortfolio(id: string): Promise<void> {
  await api(`/api/portfolios/${encodeURIComponent(id)}/unpublish`, { method: "POST", body: {} });
}

export async function deletePortfolio(id: string): Promise<void> {
  await api(`/api/portfolios/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Prism AI conversation for one portfolio. Invalid stored messages are dropped. */
export async function loadConversation(portfolioId: string): Promise<ChatMessage[]> {
  const { messages } = await api<{ messages: unknown }>(`/api/portfolios/${encodeURIComponent(portfolioId)}/conversation`);
  if (!Array.isArray(messages)) return [];
  return messages.flatMap((m) => {
    const r = chatMessage.safeParse(m);
    return r.success ? [r.data] : [];
  }).slice(-60);
}

export async function saveConversation(portfolioId: string, messages: ChatMessage[]): Promise<void> {
  await api(`/api/portfolios/${encodeURIComponent(portfolioId)}/conversation`, { method: "PUT", body: { messages: messages.slice(-60) } });
}
