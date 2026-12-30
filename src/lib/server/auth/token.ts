import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** An unguessable session token: 32 random bytes, 43 URL-safe characters. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Hex SHA-256. Session tokens are stored only in this form, so a copy of the table cannot be used to sign in. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
