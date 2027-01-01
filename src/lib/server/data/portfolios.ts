import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { DeleteCommand, GetCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { parseDoc } from "@/lib/doc";
import type { PortfolioDoc } from "@/lib/schema";
import { slugCandidates, validateSlug } from "@/lib/slug";
import { db, failedConditions, isConditionFailure, tables } from "@/lib/server/db/client";
import { HttpError, notFound } from "@/lib/server/errors";

/** DynamoDB items are limited to 400 KB, so a draft or a published snapshot is capped below that. */
export const MAX_DOC_BYTES = 350_000;
/** Caps what one account can store, since sign-up is open. */
export const MAX_PORTFOLIOS = 50;

export interface PortfolioSummary {
  id: string;
  slug: string;
  title: string;
  updated_at: string;
  published_at: string | null;
}

interface PortfolioItem {
  ownerId: string;
  id: string;
  slug: string;
  title: string;
  draft: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

/** Validates a document from the browser. The server never trusts what the editor already checked. */
function checkDoc(raw: unknown): PortfolioDoc {
  const parsed = parseDoc(raw);
  if (!parsed.ok) throw new HttpError(400, parsed.error);
  return parsed.doc;
}

function encodeDoc(doc: PortfolioDoc): string {
  const text = JSON.stringify(doc);
  if (Buffer.byteLength(text, "utf8") > MAX_DOC_BYTES) {
    throw new HttpError(413, "This portfolio is too large to save. Remove some text or facets and try again.");
  }
  return text;
}

function readDoc(stored: unknown): PortfolioDoc {
  let raw: unknown;
  try {
    raw = JSON.parse(String(stored));
  } catch {
    throw new HttpError(422, "This draft could not be read.");
  }
  const parsed = parseDoc(raw);
  if (!parsed.ok) throw new HttpError(422, `This draft could not be read: ${parsed.error}`);
  return parsed.doc;
}

async function getItem(ownerId: string, id: string): Promise<PortfolioItem | null> {
  const r = await db().send(new GetCommand({ TableName: tables.portfolios, Key: { ownerId, id }, ConsistentRead: true }));
  return (r.Item as PortfolioItem | undefined) ?? null;
}

async function countPortfolios(ownerId: string): Promise<number> {
  let count = 0;
  let start: Record<string, unknown> | undefined;
  do {
    const r = await db().send(new QueryCommand({
      TableName: tables.portfolios,
      KeyConditionExpression: "#o = :o",
      ExpressionAttributeNames: { "#o": "ownerId" },
      ExpressionAttributeValues: { ":o": ownerId },
      Select: "COUNT",
      ConsistentRead: true,
      ExclusiveStartKey: start,
    }));
    count += r.Count ?? 0;
    start = r.LastEvaluatedKey;
  } while (start);
  return count;
}

export async function listPortfolios(ownerId: string): Promise<PortfolioSummary[]> {
  const items: PortfolioItem[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const r = await db().send(new QueryCommand({
      TableName: tables.portfolios,
      KeyConditionExpression: "#o = :o",
      // The draft can be large and the dashboard does not show it.
      ProjectionExpression: "#i, #s, #t, #u, #p",
      ExpressionAttributeNames: { "#o": "ownerId", "#i": "id", "#s": "slug", "#t": "title", "#u": "updatedAt", "#p": "publishedAt" },
      ExpressionAttributeValues: { ":o": ownerId },
      ConsistentRead: true,
      ExclusiveStartKey: start,
    }));
    items.push(...((r.Items ?? []) as PortfolioItem[]));
    start = r.LastEvaluatedKey;
  } while (start);
  return items
    .map((p) => ({ id: p.id, slug: p.slug, title: p.title, updated_at: p.updatedAt, published_at: p.publishedAt ?? null }))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** Creates the draft and claims its address in one transaction, so two people can never get the same address. */
export async function createPortfolio(ownerId: string, slugRaw: string, docRaw: unknown): Promise<string> {
  const s = validateSlug(slugRaw);
  if (!s.ok) throw new HttpError(400, s.error);
  const doc = checkDoc(docRaw);
  const draft = encodeDoc(doc);
  if ((await countPortfolios(ownerId)) >= MAX_PORTFOLIOS) {
    throw new HttpError(400, `You can keep up to ${MAX_PORTFOLIOS} Prism Portfolios. Delete one to make room.`);
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  const item: PortfolioItem = { ownerId, id, slug: s.slug, title: (doc.profile.name || s.slug).slice(0, 120), draft, createdAt: now, updatedAt: now };
  try {
    await db().send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: tables.slugs, Item: { slug: s.slug, portfolioId: id, ownerId, createdAt: now }, ConditionExpression: "attribute_not_exists(#s)", ExpressionAttributeNames: { "#s": "slug" } } },
        { Put: { TableName: tables.portfolios, Item: item, ConditionExpression: "attribute_not_exists(#i)", ExpressionAttributeNames: { "#i": "id" } } },
      ],
    }));
  } catch (e) {
    if (failedConditions(e).includes(0)) throw new HttpError(409, "That address is already taken. Choose another.");
    throw e;
  }
  return id;
}

export async function getPortfolio(ownerId: string, id: string) {
  const item = await getItem(ownerId, id);
  if (!item) return null;
  return {
    row: { id: item.id, slug: item.slug, title: item.title, updated_at: item.updatedAt },
    doc: readDoc(item.draft),
    publishedAt: item.publishedAt ?? null,
  };
}

/** Saves the private draft. Returns the time of the save. */
export async function saveDraft(ownerId: string, id: string, docRaw: unknown): Promise<string> {
  const doc = checkDoc(docRaw);
  const draft = encodeDoc(doc);
  const now = new Date().toISOString();
  try {
    await db().send(new UpdateCommand({
      TableName: tables.portfolios,
      Key: { ownerId, id },
      ConditionExpression: "attribute_exists(#i)",
      UpdateExpression: "SET #d = :d, #t = :t, #u = :u",
      ExpressionAttributeNames: { "#i": "id", "#d": "draft", "#t": "title", "#u": "updatedAt" },
      ExpressionAttributeValues: { ":d": draft, ":t": doc.profile.name.slice(0, 120), ":u": now },
    }));
  } catch (e) {
    if (isConditionFailure(e)) throw notFound();
    throw e;
  }
  return now;
}

/** Copies the validated draft into the public snapshot. Later draft edits stay private until the next publish. */
export async function publishPortfolio(ownerId: string, id: string, docRaw: unknown): Promise<string> {
  const doc = checkDoc(docRaw);
  const text = encodeDoc(doc);
  const item = await getItem(ownerId, id);
  if (!item) throw notFound();
  const now = new Date().toISOString();
  try {
    await db().send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: tables.portfolios,
            Key: { ownerId, id },
            ConditionExpression: "attribute_exists(#i)",
            UpdateExpression: "SET #d = :d, #t = :t, #u = :now, #p = :now",
            ExpressionAttributeNames: { "#i": "id", "#d": "draft", "#t": "title", "#u": "updatedAt", "#p": "publishedAt" },
            ExpressionAttributeValues: { ":d": text, ":t": doc.profile.name.slice(0, 120), ":now": now },
          },
        },
        {
          Update: {
            TableName: tables.slugs,
            Key: { slug: item.slug },
            ConditionExpression: "#pid = :id AND #o = :o",
            UpdateExpression: "SET #s = :d, #p = :now",
            ExpressionAttributeNames: { "#pid": "portfolioId", "#o": "ownerId", "#s": "snapshot", "#p": "publishedAt" },
            ExpressionAttributeValues: { ":id": id, ":o": ownerId, ":d": text, ":now": now },
          },
        },
      ],
    }));
  } catch (e) {
    if (isConditionFailure(e)) throw notFound();
    throw e;
  }
  return now;
}

export async function unpublishPortfolio(ownerId: string, id: string): Promise<void> {
  const item = await getItem(ownerId, id);
  if (!item) throw notFound();
  try {
    await db().send(new TransactWriteCommand({
      TransactItems: [
        { Update: { TableName: tables.portfolios, Key: { ownerId, id }, ConditionExpression: "attribute_exists(#i)", UpdateExpression: "REMOVE #p", ExpressionAttributeNames: { "#i": "id", "#p": "publishedAt" } } },
        {
          Update: {
            TableName: tables.slugs,
            Key: { slug: item.slug },
            ConditionExpression: "#pid = :id AND #o = :o",
            UpdateExpression: "REMOVE #s, #p",
            ExpressionAttributeNames: { "#pid": "portfolioId", "#o": "ownerId", "#s": "snapshot", "#p": "publishedAt" },
            ExpressionAttributeValues: { ":id": id, ":o": ownerId },
          },
        },
      ],
    }));
  } catch (e) {
    if (isConditionFailure(e)) throw notFound();
    throw e;
  }
}

/** Deletes the draft, its address and its Prism AI conversation. The public page goes offline with it. */
export async function deletePortfolio(ownerId: string, id: string): Promise<void> {
  const item = await getItem(ownerId, id);
  if (!item) throw notFound();
  try {
    await db().send(new TransactWriteCommand({
      TransactItems: [
        { Delete: { TableName: tables.portfolios, Key: { ownerId, id }, ConditionExpression: "attribute_exists(#i)", ExpressionAttributeNames: { "#i": "id" } } },
        {
          Delete: {
            TableName: tables.slugs,
            Key: { slug: item.slug },
            ConditionExpression: "#pid = :id AND #o = :o",
            ExpressionAttributeNames: { "#pid": "portfolioId", "#o": "ownerId" },
            ExpressionAttributeValues: { ":id": id, ":o": ownerId },
          },
        },
      ],
    }));
  } catch (e) {
    if (isConditionFailure(e)) throw notFound();
    throw e;
  }
  await db().send(new DeleteCommand({ TableName: tables.conversations, Key: { ownerId, portfolioId: id } })).catch(() => {});
}

/** The public snapshot behind /p/<slug>, or null when the address is unused or not published. */
export async function getPublished(slug: string): Promise<{ doc: PortfolioDoc; ownerId: string; publishedAt: string } | null> {
  const r = await db().send(new GetCommand({ TableName: tables.slugs, Key: { slug }, ConsistentRead: true }));
  const item = r.Item;
  if (!item || typeof item.snapshot !== "string") return null;
  let raw: unknown;
  try {
    raw = JSON.parse(item.snapshot);
  } catch {
    return null;
  }
  const parsed = parseDoc(raw);
  return parsed.ok ? { doc: parsed.doc, ownerId: String(item.ownerId), publishedAt: String(item.publishedAt ?? "") } : null;
}

/** Checks the portfolio exists and belongs to the owner, for data that hangs off it. */
export async function assertOwns(ownerId: string, id: string): Promise<void> {
  if (!(await getItem(ownerId, id))) throw notFound();
}

/**
 * Creates a portfolio at an address made from `baseText`, adding a short random ending when the address is taken.
 * Used when the person has not chosen an address yet; they can change it later with renameSlug.
 */
export async function createPortfolioAuto(ownerId: string, baseText: string, docRaw: unknown): Promise<{ id: string; slug: string }> {
  for (const slug of slugCandidates(baseText, () => randomBytes(2).toString("hex"))) {
    try {
      return { id: await createPortfolio(ownerId, slug, docRaw), slug };
    } catch (e) {
      if (e instanceof HttpError && e.status === 409) continue;
      throw e;
    }
  }
  throw new HttpError(409, "Could not find a free address. Try again in a moment.");
}

/**
 * Moves a portfolio to a new address in one transaction: the new address is claimed, the old one released, and a
 * published page moves with it. Two people can never end up with the same address.
 */
export async function renameSlug(ownerId: string, id: string, slugRaw: string): Promise<string> {
  const s = validateSlug(slugRaw);
  if (!s.ok) throw new HttpError(400, s.error);
  const item = await getItem(ownerId, id);
  if (!item) throw notFound();
  if (item.slug === s.slug) return s.slug;
  const old = (await db().send(new GetCommand({ TableName: tables.slugs, Key: { slug: item.slug }, ConsistentRead: true }))).Item;
  const now = new Date().toISOString();
  const moved: Record<string, unknown> = { slug: s.slug, portfolioId: id, ownerId, createdAt: String(old?.createdAt ?? now) };
  if (old && typeof old.snapshot === "string") { moved.snapshot = old.snapshot; moved.publishedAt = old.publishedAt; }
  try {
    await db().send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: tables.slugs, Item: moved, ConditionExpression: "attribute_not_exists(#s)", ExpressionAttributeNames: { "#s": "slug" } } },
        { Delete: { TableName: tables.slugs, Key: { slug: item.slug }, ConditionExpression: "#pid = :id AND #o = :o", ExpressionAttributeNames: { "#pid": "portfolioId", "#o": "ownerId" }, ExpressionAttributeValues: { ":id": id, ":o": ownerId } } },
        {
          Update: {
            TableName: tables.portfolios,
            Key: { ownerId, id },
            ConditionExpression: "attribute_exists(#i) AND #s = :old",
            UpdateExpression: "SET #s = :new, #u = :now",
            ExpressionAttributeNames: { "#i": "id", "#s": "slug", "#u": "updatedAt" },
            ExpressionAttributeValues: { ":old": item.slug, ":new": s.slug, ":now": now },
          },
        },
      ],
    }));
  } catch (e) {
    const failed = failedConditions(e);
    if (failed.includes(0)) throw new HttpError(409, "That address is already taken. Choose another.");
    if (isConditionFailure(e)) throw new HttpError(409, "The address changed while you were editing it. Reload the page and try again.");
    throw e;
  }
  return s.slug;
}
