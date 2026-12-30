import "server-only";
import { randomUUID } from "node:crypto";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { db, isConditionFailure, tables } from "@/lib/server/db/client";
import { hashPassword } from "./password";

export interface UserRecord {
  email: string;
  id: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export async function getUserByEmail(email: string): Promise<UserRecord | undefined> {
  const r = await db().send(new GetCommand({ TableName: tables.users, Key: { email }, ConsistentRead: true }));
  return r.Item as UserRecord | undefined;
}

/** Creates the account. Returns null when that email is already registered; the condition makes this safe under races. */
export async function createUser(email: string, name: string, password: string): Promise<UserRecord | null> {
  const user: UserRecord = { email, id: randomUUID(), name, passwordHash: await hashPassword(password), createdAt: new Date().toISOString() };
  try {
    await db().send(new PutCommand({ TableName: tables.users, Item: user, ConditionExpression: "attribute_not_exists(email)" }));
    return user;
  } catch (e) {
    if (isConditionFailure(e)) return null;
    throw e;
  }
}
