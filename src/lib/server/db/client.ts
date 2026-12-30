import "server-only";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB access for accounts, sessions and portfolios. Credentials come from the default AWS chain: the
 * AWS_PROFILE named in .env.local while developing, the execution role when deployed.
 * Table names must match scripts/dynamodb-setup.mjs.
 */
const prefix = process.env.DYNAMODB_TABLE_PREFIX ?? "prism-";

export const tables = {
  users: `${prefix}users`,
  sessions: `${prefix}sessions`,
  portfolios: `${prefix}portfolios`,
  slugs: `${prefix}slugs`,
  conversations: `${prefix}ai-conversations`,
  assets: `${prefix}assets`,
} as const;

let client: DynamoDBDocumentClient | undefined;

export function db(): DynamoDBDocumentClient {
  client ??= DynamoDBDocumentClient.from(
    new DynamoDBClient({ region: process.env.DYNAMODB_REGION || process.env.AWS_REGION || "us-east-1" }),
    { marshallOptions: { removeUndefinedValues: true } },
  );
  return client;
}

/** Positions of the transaction items whose ConditionExpression was false. */
export function failedConditions(e: unknown): number[] {
  const reasons = (e as { CancellationReasons?: { Code?: string }[] } | null)?.CancellationReasons;
  if (!Array.isArray(reasons)) return [];
  return reasons.flatMap((r, i) => (r?.Code === "ConditionalCheckFailed" ? [i] : []));
}

/** True when a single write, or any item of a transaction, failed because its ConditionExpression was false. */
export function isConditionFailure(e: unknown): boolean {
  return (e as { name?: string } | null)?.name === "ConditionalCheckFailedException" || failedConditions(e).length > 0;
}
