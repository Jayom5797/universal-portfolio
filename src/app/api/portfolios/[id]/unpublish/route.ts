import { assertSameOrigin, handle, json, requireId, requireUser } from "@/lib/server/api";
import { unpublishPortfolio } from "@/lib/server/data/portfolios";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    await unpublishPortfolio(user.id, requireId((await ctx.params).id));
    return json({ ok: true });
  });
}
