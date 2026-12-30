import { z } from "zod";
import { assertSameOrigin, handle } from "@/lib/server/api";
import { getServerUser } from "@/lib/server/backend";
import { presignUpload } from "@/lib/server/s3";
import { uploadKinds, checkFile, uploadRules } from "@/lib/uploads";

const body = z.object({ kind: z.enum(uploadKinds), name: z.string().min(1).max(200), size: z.number().int().positive() });

async function handlePost(request: Request) {
  const user = await getServerUser();
  if (!user) return Response.json({ error: "Sign in to upload files." }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid upload request." }, { status: 400 });
  const { kind, name, size } = parsed.data;
  const check = checkFile(kind, name, size);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });
  const key = `u/${user.id}/${crypto.randomUUID()}.${check.ext}`;
  const post = await presignUpload(key, check.mime, uploadRules[kind].maxBytes);
  return Response.json({ key, mime: check.mime, url: post.url, fields: post.fields });
}

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    return handlePost(request);
  });
}
