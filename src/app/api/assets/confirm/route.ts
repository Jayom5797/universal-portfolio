import { z } from "zod";
import { assertSameOrigin, handle } from "@/lib/server/api";
import { getServerUser } from "@/lib/server/backend";
import { putAsset } from "@/lib/server/data/assets";
import { deleteObject, headObject, readHead } from "@/lib/server/s3";
import { uploadKinds, checkFile, extOf, sniff } from "@/lib/uploads";

const body = z.object({ key: z.string().max(300), kind: z.enum(uploadKinds), name: z.string().min(1).max(200) });

/** After the browser uploads to S3, the server checks size and file signature; invalid files are deleted. */
async function handlePost(request: Request) {
  const user = await getServerUser();
  if (!user) return Response.json({ error: "Sign in to upload files." }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const { key, kind, name } = parsed.data;
  const prefix = `u/${user.id}/`;
  if (!key.startsWith(prefix) || !/^[0-9a-f-]{36}\.[a-z0-9]{2,4}$/.test(key.slice(prefix.length))) {
    return Response.json({ error: "Not your file." }, { status: 403 });
  }
  let size = 0;
  try {
    size = Number((await headObject(key)).ContentLength ?? 0);
  } catch {
    return Response.json({ error: "Upload not found. Try again." }, { status: 404 });
  }
  const check = checkFile(kind, name, size);
  const problem = !check.ok ? check.error : extOf(key) !== check.ext ? "File type changed during upload." : sniff(check.ext, await readHead(key), size);
  if (problem || !check.ok) {
    await deleteObject(key).catch(() => {});
    return Response.json({ error: problem || "This file is not allowed." }, { status: 400 });
  }
  // The server records the metadata itself, from the file it just validated.
  await putAsset(user.id, { key, kind, mime: check.mime, size, name });
  return Response.json({ ref: { key, name, mime: check.mime, size } });
}

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    return handlePost(request);
  });
}
