import { z } from "zod";
import { getServerUser } from "@/lib/server/backend";
import { signedGetUrl } from "@/lib/server/s3";

const body = z.object({ keys: z.array(z.string().max(300)).max(100) });

/** Short-lived read URLs for the signed-in owner's own uploads (editor preview of drafts). */
export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const own = parsed.data.keys.filter((k) => k.startsWith(`u/${user.id}/`) && !k.includes(".."));
  const urls: Record<string, string> = {};
  await Promise.all(own.map(async (k) => { urls[k] = await signedGetUrl(k, 3600); }));
  return Response.json({ urls });
}
