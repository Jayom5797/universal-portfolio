// Creates the DynamoDB tables Prism needs. Safe to run again: tables that already exist are left alone.
//
//   npm run dynamodb:setup
//
// It reads AWS_PROFILE and AWS_REGION from .env.local, like the dev server. Without that file, set them in the shell.
//
// Every table name starts with DYNAMODB_TABLE_PREFIX (default "prism-"), so nothing else in the account is touched.
// Tables are on-demand (no charge while idle) and have deletion protection on. To remove one on purpose:
//   aws dynamodb update-table --table-name <name> --no-deletion-protection-enabled
import {
  CreateTableCommand,
  DescribeTableCommand,
  DescribeTimeToLiveCommand,
  DynamoDBClient,
  UpdateTimeToLiveCommand,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";

const region = process.env.DYNAMODB_REGION || process.env.AWS_REGION || "us-east-1";
const prefix = process.env.DYNAMODB_TABLE_PREFIX ?? "prism-";
const client = new DynamoDBClient({ region });

const str = (AttributeName) => ({ AttributeName, AttributeType: "S" });
const key = (AttributeName, KeyType) => ({ AttributeName, KeyType });

// Keep in step with src/lib/server/db/client.ts.
const tables = [
  { name: "users", attrs: [str("email")], keys: [key("email", "HASH")] },
  // Sessions and sign-in rate-limit counters. Rows expire through the `ttl` attribute (epoch seconds).
  { name: "sessions", attrs: [str("pk")], keys: [key("pk", "HASH")], ttl: "ttl" },
  { name: "portfolios", attrs: [str("ownerId"), str("id")], keys: [key("ownerId", "HASH"), key("id", "RANGE")] },
  // One row per Prism Profile address. Holds the public snapshot while the portfolio is published.
  { name: "slugs", attrs: [str("slug")], keys: [key("slug", "HASH")] },
  { name: "ai-conversations", attrs: [str("ownerId"), str("portfolioId")], keys: [key("ownerId", "HASH"), key("portfolioId", "RANGE")] },
  { name: "assets", attrs: [str("ownerId"), str("s3Key")], keys: [key("ownerId", "HASH"), key("s3Key", "RANGE")] },
];

async function exists(TableName) {
  try {
    await client.send(new DescribeTableCommand({ TableName }));
    return true;
  } catch (e) {
    if (e?.name === "ResourceNotFoundException") return false;
    throw e;
  }
}

console.log(`Region ${region}, table prefix "${prefix}"`);
for (const t of tables) {
  const TableName = prefix + t.name;
  if (await exists(TableName)) {
    console.log(`exists   ${TableName}`);
  } else {
    await client.send(new CreateTableCommand({
      TableName,
      AttributeDefinitions: t.attrs,
      KeySchema: t.keys,
      BillingMode: "PAY_PER_REQUEST",
      DeletionProtectionEnabled: true,
      Tags: [{ Key: "project", Value: "universal-portfolio" }],
    }));
    await waitUntilTableExists({ client, maxWaitTime: 180 }, { TableName });
    console.log(`created  ${TableName}`);
  }
  if (t.ttl) {
    const { TimeToLiveDescription: d } = await client.send(new DescribeTimeToLiveCommand({ TableName }));
    if (d?.TimeToLiveStatus === "ENABLED" || d?.TimeToLiveStatus === "ENABLING") {
      console.log(`ttl      ${TableName} on ${d.AttributeName}`);
    } else {
      await client.send(new UpdateTimeToLiveCommand({ TableName, TimeToLiveSpecification: { Enabled: true, AttributeName: t.ttl } }));
      console.log(`ttl      ${TableName} enabled on ${t.ttl}`);
    }
  }
}
console.log("Done.");
