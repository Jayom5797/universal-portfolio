// Validates skills/ and the main skill without writing anything. Exit code 1 when anything is wrong.
//
//   node scripts/validate-skills.mjs
import { readTree } from "./lib/skills-build.mjs";
import { validateSkillTree } from "./lib/skills-validate.mjs";

const { errors, warnings, parsed } = validateSkillTree(readTree());
for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  console.error(`Skills are not valid (${errors.length}):\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
console.log(`${parsed.length} skills are valid: ${parsed.map((p) => p.meta.id).join(", ")}`);
