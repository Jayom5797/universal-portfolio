import { assertSameOrigin, handle, json, readBody, requireId, requireUser } from "@/lib/server/api";
import { publishPortfolio } from "@/lib/server/data/portfolios";

/** Saves the document as the draft and copies it to the public page at the portfolio's own address. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const id = requireId((await ctx.params).id);
    const raw = (await readBody(request, 400_000)) as { doc?: unknown } | null;
    return json({ publishedAt: await publishPortfolio(user.id, id, raw?.doc) });
  });
}
