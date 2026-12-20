import "server-only";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

/** Owner decision: Amazon first-party models only. Any other id in AI_MODEL_IDS is ignored. */
const DEFAULT_CHAIN = ["us.amazon.nova-2-lite-v1:0", "us.amazon.nova-lite-v1:0"];
const AMAZON_MODEL = /^(us\.|eu\.|apac\.|global\.)?amazon\.nova-[a-z0-9-]+(:\d+)?$/;

export function modelChain(): string[] {
  const configured = (process.env.AI_MODEL_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const allowed = configured.filter((id) => AMAZON_MODEL.test(id));
  return allowed.length ? allowed : DEFAULT_CHAIN;
}

let bedrock: ReturnType<typeof createAmazonBedrock> | undefined;
export function model(id: string) {
  // BEDROCK_REGION comes from the Amplify Bedrock integration; locally it falls back to us-east-1.
  bedrock ??= createAmazonBedrock({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION || "us-east-1", credentialProvider: fromNodeProviderChain() });
  return bedrock(id);
}
