import "server-only";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { db, tables } from "@/lib/server/db/client";

/** Metadata for a file the server has already validated and stored in S3. The S3 key starts with u/<ownerId>/. */
export async function putAsset(ownerId: string, a: { key: string; kind: string; mime: string; size: number; name: string }): Promise<void> {
  await db().send(new PutCommand({
    TableName: tables.assets,
    Item: { ownerId, s3Key: a.key, kind: a.kind, mime: a.mime, sizeBytes: a.size, fileName: a.name.slice(0, 200), createdAt: new Date().toISOString() },
  }));
}
