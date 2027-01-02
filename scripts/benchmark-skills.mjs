// Reports the size of the skill engine's instructions and compares it with the recorded baseline (skills/baseline.json).
//
//   node scripts/benchmark-skills.mjs          a readable table
//   node scripts/benchmark-skills.mjs --json   the same numbers as JSON
//
// Every token figure here is an ESTIMATE (characters / 4). Phase 1 does not change any request, and the app does not yet record the
// usage a provider reports, so nothing here measures real consumption. The text is built with the same functions the router uses
// (src/lib/skills/assemble.mjs), so the character counts are the real ones.
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { assemble, menuText, modelSectionsFor, partText } from "../src/lib/skills/assemble.mjs";
import { GENERATED, ROOT, readTree, render } from "./lib/skills-build.mjs";
import { parseSkillMd, validateSkillTree } from "./lib/skills-validate.mjs";

const est = (chars) => Math.ceil(chars / 4);
const out = render(readTree());
if (!out.files) {
  console.error(`Skills are not valid (${out.errors.length}):\n${out.errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
const baseline = JSON.parse(readFileSync(path.join(ROOT, "skills/baseline.json"), "utf8"));
const tree = readTree();
const main = parseSkillMd(tree.main.text).body;

// Rebuild what a "select a layout for one section" request would carry, for each section skill, using the router's own text functions.
const catalog = out.catalog;
const registry = Object.fromEntries(
  validateSkillTree(tree).parsed.map((p) => [p.meta.id, p.md.sections.map((s) => [s.heading, s.text])]),
);
const byId = new Map(catalog.map((s) => [s.id, s]));
const skillRows = catalog.map((s) => {
  const sections = registry[s.id];
  const model = partText(s.id, s.category, sections);
  return { id: s.id, category: s.category, wholeFileChars: sections.reduce((n, [h, t]) => n + h.length + t.length + 6, 0), modelFacingChars: model ? model.length : 0 };
});

const requests = catalog.filter((s) => s.category === "section").map((s) => {
  const order = [];
  const seen = new Set();
  const visit = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const d of byId.get(id).dependencies) visit(d);
    order.push(id);
  };
  visit(s.id);
  const parts = order.map((id) => partText(id, byId.get(id).category, registry[id]));
  const menu = menuText(s.sections[0], s.variants, s.fallbackVariant);
  const text = assemble(main, parts, menu);
  return { skill: s.id, skillsLoaded: order, variants: s.variants.length, mainChars: main.length, menuChars: menu.length, totalChars: text.length, totalTokensEstimated: est(text.length) };
});

const size = (f) => statSync(path.join(ROOT, f)).size;
const report = {
  kind: "estimated",
  note: "Characters / 4. Not provider-reported usage. Phase 1 changes no request.",
  main: { chars: main.length, tokensEstimated: est(main.length) },
  skills: skillRows.map((r) => ({ ...r, modelFacingTokensEstimated: est(r.modelFacingChars) })),
  selectLayoutRequests: requests,
  files: { "skills/catalog.json": size(GENERATED.catalogJson), "client catalog module": size(GENERATED.clientCatalog), "server registry module": size(GENERATED.serverRegistry) },
  baseline: {
    recordedOn: baseline.recordedOn,
    regenerateDesignFixedInstructionsChars: baseline.regenerate.design.instructionsChars,
    regenerateDesignTotalCharsAverage: baseline.regenerate.design.totalCharsAverage,
    chatSystemPromptChars: baseline.chat.systemPromptChars,
  },
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const n = (v) => v.toLocaleString("en");
  console.log("Skill engine sizes (estimated tokens = characters / 4)\n");
  console.log(`main skill                      ${n(main.length).padStart(7)} chars  ~${n(est(main.length))} tokens`);
  for (const r of skillRows) console.log(`${r.id.padEnd(31)} ${n(r.modelFacingChars).padStart(7)} chars  ~${n(est(r.modelFacingChars))} tokens   (model-facing sections; whole file ${n(r.wholeFileChars)} chars)`);
  console.log("");
  for (const r of requests) {
    console.log(`A request to choose a ${r.skill.split(".")[1]} layout would carry ${n(r.totalChars)} characters of instructions (~${n(r.totalTokensEstimated)} tokens): main ${n(r.mainChars)} + skills ${r.skillsLoaded.join(" + ")} + a menu of ${r.variants} variants (${n(r.menuChars)}).`);
  }
  console.log("");
  console.log(`Recorded baseline (${baseline.recordedOn}): a regenerate-design request carries ${n(baseline.regenerate.design.instructionsChars)} characters of fixed instructions and ${n(baseline.regenerate.design.totalCharsAverage)} in all on average;`);
  console.log(`the chat system prompt is ${n(baseline.chat.systemPromptChars)} characters on every turn.`);
  console.log("");
  console.log("Generated files:", Object.entries(report.files).map(([k, v]) => `${k} ${n(v)} bytes`).join(", "));
  console.log("\nThese are estimates of instruction text only. They are not a comparison of cost or quality: the two kinds of request do different work,");
  console.log("and real consumption can only be read from provider-reported usage, which the app does not record yet.");
  console.log(`Model-facing sections loaded for a section skill: ${modelSectionsFor("section").join(", ")}.`);
}
