import "server-only";
import { DeleteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db, tables } from "@/lib/server/db/client";
import { sha256Hex } from "./token";

/**
 * Fixed-window counters kept in DynamoDB, so the limit holds across server instances and restarts.
 * The attempt is counted before the password is checked, so parallel guesses cannot all slip through.
 * Counter rows live in the sessions table under `rl#` keys and expire through the same ttl attribute.
 */
const rowFor = (bucket: string, windowSeconds: number, now: number) => `rl#${bucket}#${now - (now % windowSeconds)}`;

export async function hit(bucket: string, limit: number, windowSeconds: number): Promise<{ ok: boolean; retryAfter: number }> {
  const now = Math.floor(Date.now() / 1000);
  const start = now - (now % windowSeconds);
  const r = await db().send(new UpdateCommand({
    TableName: tables.sessions,
    Key: { pk: rowFor(bucket, windowSeconds, now) },
    UpdateExpression: "ADD #h :one SET #t = :ttl",
    ExpressionAttributeNames: { "#h": "hits", "#t": "ttl" },
    ExpressionAttributeValues: { ":one": 1, ":ttl": start + windowSeconds + 3600 },
    ReturnValues: "UPDATED_NEW",
  }));
  return { ok: Number(r.Attributes?.hits ?? 1) <= limit, retryAfter: Math.max(1, start + windowSeconds - now) };
}

/** Forgets the counter of the current window, used after a successful sign-in. */
export async function clear(bucket: string, windowSeconds: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await db().send(new DeleteCommand({ TableName: tables.sessions, Key: { pk: rowFor(bucket, windowSeconds, now) } })).catch(() => {});
}

/**
 * The caller's address as the hosting proxy reports it. Behind a proxy the first X-Forwarded-For entry is the client;
 * a client can forge it, so the per-email limit is what protects an account and this one limits bulk abuse.
 */
export function clientIp(headers: Headers): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = first || headers.get("x-real-ip") || "local";
  return ip.slice(0, 64).replace(/[^0-9a-zA-Z.:_-]/g, "_");
}

export const emailBucket = (email: string) => `in-email#${sha256Hex(email)}`;
export const ipBucket = (kind: "in" | "up", ip: string) => `${kind}-ip#${ip}`;

export const SIGNIN_WINDOW = 15 * 60;
export const SIGNIN_PER_EMAIL = 8;
// Per-IP limits are loose on purpose: many people behind one campus or office network share an address.
// The per-email limit is what protects a single account.
export const SIGNIN_PER_IP = 100;
export const SIGNUP_WINDOW = 60 * 60;
export const SIGNUP_PER_IP = 30;
