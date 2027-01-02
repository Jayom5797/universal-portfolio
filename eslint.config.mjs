import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Playwright scripts are plain CommonJS run with node.
  { files: ["tests/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Third-party files copied at build time, and Amplify build output.
    "public/pdfjs/**",
    "public/draco/**",
    "public/pdf.worker.min.mjs",
    // Written by scripts/build-skills.mjs.
    "src/lib/skills/generated/**",
    ".amplify/**",
  ]),
]);

export default eslintConfig;
