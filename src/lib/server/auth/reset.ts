import "server-only";
import { DeleteCommand, PutCommand, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db, isConditionFailure, tables } from "@/lib/server/db/client";
import { hashPassword } from "./password";
import { newToken, sha256Hex } from "./token";

/**
 * Password reset tokens. A token is 32 random bytes; only its SHA-256 is stored (so a copy of the table cannot be used to
 * reset anyone's password), in the sessions table under a `pr#` key that expires through the same `ttl` attribute.
 * It works once: reading it deletes it in the same step.
 */
export const RESET_TTL_SECONDS = 60 * 60;

const keyFor = (token: string) => ({ pk: `pr#${sha256Hex(token)}` });

export async function createResetToken(user: { id: string; email: string }): Promise<string> {
  const token = newToken();
  const now = Math.floor(Date.now() / 1000);
  await db().send(new PutCommand({ TableName: tables.sessions, Item: { ...keyFor(token), userId: user.id, email: user.email, createdAt: now, ttl: now + RESET_TTL_SECONDS } }));
  return token;
}

/** Uses up a token. Returns who it was for, or null when it is unknown, expired or already used. */
export async function takeResetToken(token: string): Promise<{ userId: string; email: string } | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  try {
    const r = await db().send(new DeleteCommand({ TableName: tables.sessions, Key: keyFor(token), ConditionExpression: "attribute_exists(pk)", ReturnValues: "ALL_OLD" }));
    const item = r.Attributes;
    if (!item || typeof item.email !== "string" || typeof item.userId !== "string") return null;
    // DynamoDB removes expired rows lazily, so the expiry is checked here too.
    if (typeof item.ttl !== "number" || item.ttl <= Math.floor(Date.now() / 1000)) return null;
    return { userId: item.userId, email: item.email };
  } catch (e) {
    if (isConditionFailure(e)) return null;
    throw e;
  }
}

/** Stores a new password hash for an existing account. Returns false when the account no longer exists. */
export async function setPassword(email: string, password: string): Promise<boolean> {
  try {
    await db().send(new UpdateCommand({
      TableName: tables.users,
      Key: { email },
      ConditionExpression: "attribute_exists(email)",
      UpdateExpression: "SET passwordHash = :h, passwordChangedAt = :t",
      ExpressionAttributeValues: { ":h": await hashPassword(password), ":t": new Date().toISOString() },
    }));
    return true;
  } catch (e) {
    if (isConditionFailure(e)) return false;
    throw e;
  }
}

/**
 * Signs an account out everywhere: deletes every session row of the user, and any unused reset links. Sessions are keyed
 * by token hash, so this scans the table. That is fine for a rare event like a password reset on a small table.
 */
export async function endAllSessions(userId: string): Promise<number> {
  let removed = 0;
  let start: Record<string, unknown> | undefined;
  do {
    const page = await db().send(new ScanCommand({
      TableName: tables.sessions,
      FilterExpression: "#u = :u AND (begins_with(pk, :s) OR begins_with(pk, :p))",
      ExpressionAttributeNames: { "#u": "userId" },
      ExpressionAttributeValues: { ":u": userId, ":s": "s#", ":p": "pr#" },
      ProjectionExpression: "pk",
      ExclusiveStartKey: start,
    }));
    for (const i of page.Items ?? []) {
      await db().send(new DeleteCommand({ TableName: tables.sessions, Key: { pk: i.pk } }));
      removed++;
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return removed;
}
