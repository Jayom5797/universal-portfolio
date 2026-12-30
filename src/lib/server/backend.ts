import "server-only";
import { readSession } from "@/lib/server/auth/session";

/** The signed-in user of the current request, or null. Reads the session cookie and looks it up in DynamoDB. */
export async function getServerUser(): Promise<{ id: string; email?: string } | null> {
  const s = await readSession();
  return s ? { id: s.id, email: s.email } : null;
}
