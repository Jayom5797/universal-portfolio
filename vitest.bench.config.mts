import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Not part of `npm test`. Runs the live benchmark in tests/bench, which makes a few real calls to Amazon Bedrock and so
 * costs a little. It needs AWS credentials (AWS_PROFILE and AWS_REGION). Run it with:
 *   npx vitest run --config vitest.bench.config.mts
 */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)) } },
  test: { include: ["tests/bench/**/*.live.ts"], environment: "node", testTimeout: 900_000 },
});
