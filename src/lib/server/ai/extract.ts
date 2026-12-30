import "server-only";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

const MAX_CHARS = 40_000;
let s3: S3Client | undefined;

async function readObject(key: string): Promise<Uint8Array> {
  s3 ??= new S3Client({ region: process.env.BUCKET_REGION });
  const res = await s3.send(new GetObjectCommand({ Bucket: process.env.BUCKET_NAME, Key: key }));
  if (!res.Body) throw new Error("empty object");
  return res.Body.transformToByteArray();
}

export type Extracted = { ok: true; text: string; truncated: boolean } | { ok: false; reason: string };

/** Plain text of a résumé the user uploaded (PDF or DOCX). The caller has already checked ownership of the key. */
export async function extractResume(key: string, mime: string): Promise<Extracted> {
  let bytes: Uint8Array;
  try {
    bytes = await readObject(key);
  } catch {
    return { ok: false, reason: "The file could not be read. It may be damaged or password-protected." };
  }
  return extractFromBytes(bytes, mime);
}

/** The same extraction on bytes already in memory. Split out so it can be tested without S3. */
export async function extractFromBytes(bytes: Uint8Array, mime: string): Promise<Extracted> {
  let text = "";
  try {
    if (mime === "application/pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const r = await extractText(pdf, { mergePages: true });
      text = Array.isArray(r.text) ? r.text.join("\n") : r.text;
    } else {
      const mammoth = await import("mammoth");
      const r = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      text = r.value;
    }
  } catch {
    return { ok: false, reason: "The file could not be read. It may be damaged or password-protected." };
  }
  text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 80) return { ok: false, reason: "No readable text was found. The résumé may be a scanned image." };
  return { ok: true, text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS };
}
