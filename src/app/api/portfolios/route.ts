import { assertSameOrigin, handle, HttpError, json, readBody, requireUser } from "@/lib/server/api";
import { createPortfolio, listPortfolios } from "@/lib/server/data/portfolios";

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
    if (typeof b.slug !== "string") throw new HttpError(400, "Choose an address for your Prism Profile.");
    const id = await createPortfolio(user.id, b.slug, b.doc);
    return json({ id }, 201);
  });
}
