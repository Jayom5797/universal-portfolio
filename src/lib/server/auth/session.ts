import "server-only";
import { cookies } from "next/headers";
import { DeleteCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { db, tables } from "@/lib/server/db/client";
import { newToken, sha256Hex } from "./token";

export const SESSION_COOKIE = "prism_session";
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

const keyFor = (token: string) => ({ pk: `s#${sha256Hex(token)}` });

/** Starts a session: stores the hash of a new random token and sets the token in an HttpOnly cookie. Route handlers only. */
export async function createSession(user: SessionUser): Promise<void> {
  const token = newToken();
  const now = Math.floor(Date.now() / 1000);
  await db().send(new PutCommand({
    TableName: tables.sessions,
    Item: { ...keyFor(token), userId: user.id, email: user.email, name: user.name, createdAt: now, ttl: now + SESSION_DAYS * 86400 },
  }));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** The signed-in user of this request, or null. Never throws for a missing, malformed or expired cookie. */
export async function readSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  // Consistent read: the session written by sign-in must be visible to the very next request.
  const r = await db().send(new GetCommand({ TableName: tables.sessions, Key: keyFor(token), ConsistentRead: true }));
  const item = r.Item;
  if (!item || typeof item.userId !== "string") return null;
  // DynamoDB removes expired rows lazily (up to about two days late), so the expiry is checked here as well.
  if (typeof item.ttl !== "number" || item.ttl <= Math.floor(Date.now() / 1000)) return null;
  return { id: item.userId, email: String(item.email ?? ""), name: String(item.name ?? "") };
}

/** Ends the session of this request: deletes the stored row and the cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db().send(new DeleteCommand({ TableName: tables.sessions, Key: keyFor(token) })).catch(() => {});
  store.delete(SESSION_COOKIE);
}
