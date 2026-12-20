import { backend } from "@/lib/backend";
import type { AssetRef } from "@/lib/schema";
import { checkFile, type UploadKind } from "@/lib/uploads";

/**
 * POSTs JSON to one of our API routes. If the server could not read the session cookie (401), refresh the
 * session (which rewrites the cookie) and retry once. Observed in testing: an occasional 401 while signed in.
 */
export async function postJson(url: string, body: unknown, init?: RequestInit): Promise<Response> {
  const send = () => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), ...init });
  const first = await send();
  if (first.status !== 401) return first;
  const { data } = await backend().auth.getSession();
  return data?.session ? send() : first;
}

/**
 * Uploads straight from the browser to S3 with a presigned POST, then asks the server to validate the
 * file's size and signature. Throws an Error with a sentence the user can act on.
 */
export async function uploadFile(kind: UploadKind, file: File): Promise<AssetRef> {
  const pre = checkFile(kind, file.name, file.size);
  if (!pre.ok) throw new Error(pre.error);
  const sign = await postJson("/api/assets/presign", { kind, name: file.name, size: file.size });
  const s = await sign.json();
  if (!sign.ok) throw new Error(s.error ?? "Could not start the upload.");
  const form = new FormData();
  Object.entries(s.fields as Record<string, string>).forEach(([k, v]) => form.append(k, v));
  form.append("file", file);
  const put = await fetch(s.url, { method: "POST", body: form });
  if (!put.ok) throw new Error(put.status === 400 || put.status === 403 ? "The storage service rejected this file (type or size)." : "Upload failed. Check your connection and retry.");
  const conf = await postJson("/api/assets/confirm", { key: s.key, kind, name: file.name });
  const c = await conf.json();
  if (!conf.ok) throw new Error(c.error ?? "The file could not be validated.");
  return c.ref as AssetRef;
}
