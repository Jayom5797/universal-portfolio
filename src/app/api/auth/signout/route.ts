import { assertSameOrigin, handle, json } from "@/lib/server/api";
import { destroySession } from "@/lib/server/auth/session";

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    await destroySession();
    return json({ ok: true });
  });
}
