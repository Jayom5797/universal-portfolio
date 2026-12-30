import "server-only";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

/** Owner decision: Amazon first-party models only. Any other id in AI_MODEL_IDS is ignored. */
const DEFAULT_CHAIN = ["us.amazon.nova-2-lite-v1:0", "us.amazon.nova-lite-v1:0"];
const AMAZON_MODEL = /^(us\.|eu\.|apac\.|global\.)?amazon\.nova-[a-z0-9-]+(:\d+)?$/;

/** The model behind the Regenerate button: Amazon Nova Pro, through its US inference profile. */
const DEFAULT_REGENERATE = "us.amazon.nova-pro-v1:0";

/** AI_REGENERATE_MODEL_ID may name another Amazon Nova model. Anything else is ignored. */
export function regenerateModelId(): string {
  const id = (process.env.AI_REGENERATE_MODEL_ID ?? "").trim();
  return AMAZON_MODEL.test(id) ? id : DEFAULT_REGENERATE;
}

export function modelChain(): string[] {
  const configured = (process.env.AI_MODEL_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const allowed = configured.filter((id) => AMAZON_MODEL.test(id));
  return allowed.length ? allowed : DEFAULT_CHAIN;
}

let bedrock: ReturnType<typeof createAmazonBedrock> | undefined;
export function model(id: string) {
  // BEDROCK_REGION can be set explicitly; otherwise AWS_REGION is used, and us-east-1 when neither is set.
  bedrock ??= createAmazonBedrock({ region: process.env.BEDROCK_REGION || process.env.AWS_REGION || "us-east-1", credentialProvider: fromNodeProviderChain() });
  return bedrock(id);
}
