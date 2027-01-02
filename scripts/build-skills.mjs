// Builds the skill registry: validates skills/ and the main skill, then writes the generated files the app imports.
//
//   node scripts/build-skills.mjs           write the generated files
//   node scripts/build-skills.mjs --check   change nothing; exit 1 if a generated file is missing or out of date
import { build, staleFiles } from "./lib/skills-build.mjs";

const check = process.argv.includes("--check");

if (check) {
  const { errors, stale } = staleFiles();
  if (errors.length) {
    console.error(`Skills are not valid (${errors.length}):\n${errors.map((e) => `  - ${e}`).join("\n")}`);
    process.exit(1);
  }
  if (stale.length) {
    console.error(`Generated skill files are out of date:\n${stale.map((f) => `  - ${f}`).join("\n")}\nRun: npm run skills:build`);
    process.exit(1);
  }
  console.log("Generated skill files are up to date.");
} else {
  const out = build();
  if (!out.files) {
    console.error(`Skills are not valid (${out.errors.length}):\n${out.errors.map((e) => `  - ${e}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Built ${Object.keys(out.files).length} files from ${out.catalog.length} skills (source ${out.sourceHash}).`);
}
