import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let s3: S3Client | undefined;
const client = () => (s3 ??= new S3Client({ region: process.env.BUCKET_REGION }));
const Bucket = () => {
  const b = process.env.BUCKET_NAME;
  if (!b) throw new Error("BUCKET_NAME is not set");
  return b;
};

/** Presigned POST: S3 itself enforces the exact content type and the maximum size. */
export async function presignUpload(key: string, contentType: string, maxBytes: number) {
  return createPresignedPost(client(), {
    Bucket: Bucket(),
    Key: key,
    Conditions: [["content-length-range", 1, maxBytes], ["eq", "$Content-Type", contentType]],
    Fields: { "Content-Type": contentType },
    Expires: 300,
  });
}

export async function signedGetUrl(key: string, expiresIn = 3600) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: Bucket(), Key: key }), { expiresIn });
}

export async function headObject(key: string) {
  return client().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }));
}

/** Reads the first bytes of an object, for file-signature checks. */
export async function readHead(key: string, bytes = 512): Promise<Uint8Array> {
  const res = await client().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: `bytes=0-${bytes - 1}` }));
  return res.Body ? await res.Body.transformToByteArray() : new Uint8Array();
}

export async function deleteObject(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: key }));
}
