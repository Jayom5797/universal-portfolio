import { assertSameOrigin, handle, HttpError, json, readBody, requireUser } from "@/lib/server/api";
import { createPortfolio, createPortfolioAuto, listPortfolios } from "@/lib/server/data/portfolios";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    return json({ items: await listPortfolios(user.id) });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const raw = await readBody(request, 400_000);
    const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    // With no address given, one is made from the person's name; they can change it before they publish.
    if (b.slug === undefined || b.slug === null || b.slug === "") {
      const base = typeof b.base === "string" && b.base.trim() ? b.base.slice(0, 80) : user.email.split("@")[0];
      return json(await createPortfolioAuto(user.id, base, b.doc), 201);
    }
    if (typeof b.slug !== "string") throw new HttpError(400, "That address is not valid.");
    const id = await createPortfolio(user.id, b.slug, b.doc);
    return json({ id, slug: b.slug.trim().toLowerCase() }, 201);
  });
}
