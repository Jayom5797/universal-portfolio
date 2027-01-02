import { writeFileSync } from "node:fs";
import path from "node:path";
import { generateText } from "ai";
import { test } from "vitest";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { chooseDesign } from "@/lib/server/ai/design-plan";
import { model, regenerateModelId } from "@/lib/server/ai/provider";
import { regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { createMeter } from "@/lib/server/ai/usage";
import { planDesign } from "@/lib/skills/director";
import type { UsageRecord } from "@/lib/skills/token-budget";
/**
 * Phase 4 measurement with the real model and the provider's own usage report. Not part of `npm test`.
 * Compares a portfolio-wide design the Phase 3 way (one design request per section) with the director (code first, at most
 * one small request), and records how many calls and tokens each scenario used. Results go to BENCH_OUT.
 */
const OUT = process.env.BENCH_OUT ?? path.join(process.env.TEMP ?? ".", "p4-bench.json");
function portfolio(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", headline: "Student developer, web and small tools", bio: "I build small web apps for my campus and write about what I learn.", location: "Pune, India", email: "aarav@example.com", links: [{ label: "GitHub", url: "https://github.com/example" }] },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About", { body: "I am a third-year computer science student who likes turning messy campus problems into small, dependable tools.\n\nLast year I built a lab booking app with the lab coordinators.\n\nI write short notes about what I learn." }),
      createBlock("experience", "Experience", { items: [{ role: "Web development intern", org: "Example Labs", start: "May 2025", end: "Aug 2025", summary: "Built an internal dashboard." }, { role: "Assistant", org: "Campus IT", start: "2024", end: "2025", summary: "Helped with the help desk." }, { role: "Volunteer", org: "Code Club", start: "2023", end: "2024", summary: "Taught basics." }] }),
      createBlock("projects", "Projects", { items: [
        { title: "Campus lab booking platform", summary: "A web app that lets students reserve lab slots.", role: "Lead developer", methods: ["Next.js", "PostgreSQL"], outcome: "Used by four labs", image: null, url: "", repoUrl: "" },
        { title: "Mess feedback board", summary: "Students rate hostel meals.", role: "", methods: ["Go"], outcome: "", image: null, url: "", repoUrl: "https://github.com/example/mess" },
      ] }),
      createBlock("skills", "Skills", { groups: [{ name: "Languages", items: ["Go", "SQL", "Python", "TypeScript"] }, { name: "Tools", items: ["Git", "Docker"] }, { name: "Methods", items: ["Testing", "Code review"] }] }),
      createBlock("contact", "Contact", { message: "I am looking for a summer internship.", showEmail: true }),
    ],
  };
}
interface Row { scenario: string; kind: string; calls: number; input: number | null; output: number | null; total: number | null; source: string; note: string }
const rows: Row[] = [];
const add = (scenario: string, kind: string, r: UsageRecord, note = "") => rows.push({ scenario, kind, calls: r.calls, input: r.tokens.input, output: r.tokens.output, total: r.tokens.total, source: r.tokens.source, note });
function generator(meter: ReturnType<typeof createMeter>, modelId: string, maxOutputTokens: number): Generate {
  return async (instructions, prompt, options) => {
    const { text } = await meter.track(instructions.length + prompt.length, () => generateText({ model: model(modelId), instructions, prompt, temperature: options?.temperature ?? 0.2, maxOutputTokens, maxRetries: 1 }));
    return text;
  };
}
test("benchmark: portfolio-wide design, per section against the director", async () => {
  const doc = portfolio();
  const modelId = regenerateModelId();
  // Before (Phase 3 way): one design request per section, with the same wish.
  const wish = "a warm and honest look";
  const perSection = createMeter("design-regenerate", modelId);
  const gen3 = generator(perSection, modelId, 3000);
  for (const b of doc.blocks) await regenerateSection(doc, b, gen3, { text: false, design: true, wishes: wish });
  add("Whole page, free-text wish", "per-section (Phase 3)", perSection.finish(), `${doc.blocks.length} sections`);
  // After: the director reads the wish with code, asks the model once only when it could not, and plans in code.
  for (const [scenario, wishes] of [
    ["Whole page, keyword wish (brutalist)", "make it brutalist"],
    ["Whole page, plain regenerate", ""],
    ["Whole page, free-text wish", wish],
    ["Whole page, free-text wish, photographer", wish],
  ] as const) {
    const meter = createMeter("design-plan", modelId);
    const d = scenario.includes("photographer") ? { ...doc, profession: "photographer" } : doc;
    const answer = await chooseDesign(d, wishes, generator(meter, modelId, 120));
    const plan = planDesign(d, { choice: answer.choice });
    add(scenario, "director (Phase 4)", meter.finish({ intent: "design-plan" }), `source ${answer.source}; direction ${plan.direction ?? "none"}; ${plan.layouts.length} layout changes; ${plan.findings.filter((f) => f.severity === "error").length} errors`);
  }
  writeFileSync(OUT, JSON.stringify(rows, null, 2));
  console.log(rows.map((r) => `${r.scenario.padEnd(42)} ${r.kind.padEnd(22)} calls ${r.calls} in ${r.input ?? "-"} out ${r.output ?? "-"} total ${r.total ?? "-"} (${r.source}) ${r.note}`).join("\n"));
}, 900_000);
