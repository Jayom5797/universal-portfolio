import { handle, json } from "@/lib/server/api";
import { readSession } from "@/lib/server/auth/session";

/** The signed-in user, or `{ user: null }`. Visitors with no cookie never reach DynamoDB. */
export async function GET() {
  return handle(async () => {
    const s = await readSession();
    return json({ user: s ? { id: s.id, email: s.email, name: s.name } : null });
  });
}
