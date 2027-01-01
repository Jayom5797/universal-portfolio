import { assertSameOrigin, handle, HttpError, json, readBody, requireId, requireUser } from "@/lib/server/api";
import { hit } from "@/lib/server/auth/rate-limit";
import { deletePortfolio, getPortfolio, renameSlug, saveDraft } from "@/lib/server/data/portfolios";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const id = requireId((await ctx.params).id);
    const p = await getPortfolio(user.id, id);
    // The same answer for a missing portfolio and someone else's, so ids cannot be probed.
    if (!p) return json({ error: "That portfolio was not found, or it belongs to another account." }, 404);
    return json(p);
  });
}

export async function PUT(request: Request, ctx: Ctx) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const id = requireId((await ctx.params).id);
    const raw = (await readBody(request, 400_000)) as { doc?: unknown } | null;
    const updatedAt = await saveDraft(user.id, id, raw?.doc);
    return json({ updatedAt });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    await deletePortfolio(user.id, requireId((await ctx.params).id));
    return json({ ok: true });
  });
}

/** Changes the address of a portfolio. A published page moves with it, and the old address stops working. */
export async function PATCH(request: Request, ctx: Ctx) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const id = requireId((await ctx.params).id);
    const rate = await hit(`rename#${user.id}`, 20, 3600);
    if (!rate.ok) throw new HttpError(429, "You changed the address a lot just now. Wait a little and try again.", { "retry-after": String(rate.retryAfter) });
    const raw = (await readBody(request, 2048)) as { slug?: unknown } | null;
    if (typeof raw?.slug !== "string") throw new HttpError(400, "Enter an address.");
    return json({ slug: await renameSlug(user.id, id, raw.slug) });
  });
}
