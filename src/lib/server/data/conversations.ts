import "server-only";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { chatMessage, type ChatMessage } from "@/lib/ai/protocol";
import { db, tables } from "@/lib/server/db/client";
import { HttpError } from "@/lib/server/errors";
import { assertOwns, MAX_DOC_BYTES } from "./portfolios";

export const MAX_MESSAGES = 60;

/** Keeps the newest messages that fit in one DynamoDB item. */
export function fitMessages(messages: ChatMessage[], maxBytes = MAX_DOC_BYTES): ChatMessage[] {
  let list = messages.slice(-MAX_MESSAGES);
  while (list.length > 1 && Buffer.byteLength(JSON.stringify(list), "utf8") > maxBytes) list = list.slice(1);
  if (Buffer.byteLength(JSON.stringify(list), "utf8") > maxBytes) throw new HttpError(413, "That conversation is too large to save.");
  return list;
}

/** Invalid stored messages are dropped. */
function validMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((m) => {
    const r = chatMessage.safeParse(m);
    return r.success ? [r.data] : [];
  });
}

export async function loadConversation(ownerId: string, portfolioId: string): Promise<ChatMessage[]> {
  await assertOwns(ownerId, portfolioId);
  const r = await db().send(new GetCommand({ TableName: tables.conversations, Key: { ownerId, portfolioId }, ConsistentRead: true }));
  const stored = r.Item?.messages;
  if (typeof stored !== "string") return [];
  try {
    return validMessages(JSON.parse(stored)).slice(-MAX_MESSAGES);
  } catch {
    return [];
  }
}

export async function saveConversation(ownerId: string, portfolioId: string, raw: unknown): Promise<void> {
  await assertOwns(ownerId, portfolioId);
  const messages = fitMessages(validMessages(raw));
  await db().send(new PutCommand({
    TableName: tables.conversations,
    Item: { ownerId, portfolioId, messages: JSON.stringify(messages), updatedAt: new Date().toISOString() },
  }));
}
