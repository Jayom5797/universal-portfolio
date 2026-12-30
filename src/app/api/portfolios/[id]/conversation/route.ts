import { assertSameOrigin, handle, json, readBody, requireId, requireUser } from "@/lib/server/api";
import { loadConversation, saveConversation } from "@/lib/server/data/conversations";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    return json({ messages: await loadConversation(user.id, requireId((await ctx.params).id)) });
  });
}

export async function PUT(request: Request, ctx: Ctx) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const raw = (await readBody(request, 400_000)) as { messages?: unknown } | null;
    await saveConversation(user.id, requireId((await ctx.params).id), raw?.messages);
    return json({ ok: true });
  });
}
