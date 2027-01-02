import { writeFileSync } from "node:fs";
import path from "node:path";
import { Output, generateText, jsonSchema, streamText } from "ai";
import { test } from "vitest";
import { z } from "zod";
import { planChatContext, type ChatContextPlan } from "@/lib/ai/chat-context";
import { normalizeTurn, turnResult, type InvalidOp, type TurnResult } from "@/lib/ai/protocol";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { model, modelChain, regenerateModelId } from "@/lib/server/ai/provider";
import { systemPrompt, systemPromptFor, turnMessages } from "@/lib/server/ai/prompt";
import { regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { createMeter } from "@/lib/server/ai/usage";
import type { UsageRecord } from "@/lib/skills/token-budget";

/**
 * A small, controlled benchmark against the real model: the same request before Phase 3 and after it, measured with the
 * provider's own usage report. One run of each, so it costs a few cents. Results go to the file named by BENCH_OUT.
 * "Before" is rebuilt from the same code with the new behaviour turned off: the complete chat prompt without the
 * set_layout line (which Phase 3 added), and the design request with skills off (the old prompt and no layout).
 */
const OUT = process.env.BENCH_OUT ?? path.join(process.env.TEMP ?? ".", "p3-bench.json");
const SET_LAYOUT = /- set_layout:[^\n]*\n/;
const turnSchema = jsonSchema<{ result: TurnResult; invalid: InvalidOp[] }>(z.toJSONSchema(turnResult, { io: "input" }) as Parameters<typeof jsonSchema>[0], { validate: (v) => ({ success: true, value: normalizeTurn(v) }) });

function portfolio(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", headline: "Student developer, web and small tools", bio: "I build small web apps for my campus and write about what I learn.", location: "Pune, India", email: "aarav@example.com", links: [{ label: "GitHub", url: "https://github.com/example" }] },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About", { body: "I am a third-year computer science student who likes turning messy campus problems into small, dependable tools.\n\nLast year I built a lab booking app with the lab coordinators." }),
      createBlock("experience", "Experience", { items: [{ role: "Web development intern", org: "Example Labs", start: "May 2025", end: "Aug 2025", summary: "Built an internal dashboard for the support team and wrote the tests for its API." }, { role: "Teaching assistant", org: "Example University", start: "Jan 2025", end: "", summary: "Ran weekly lab sessions for 40 students." }] }),
      createBlock("projects", "Projects", { items: [
        { title: "Campus lab booking platform", summary: "A web app that lets students reserve lab slots.", role: "Lead developer", methods: ["Next.js", "PostgreSQL"], outcome: "Used by four labs", image: null, url: "https://lab.example.com", repoUrl: "https://github.com/example/lab" },
        { title: "Mess feedback board", summary: "Students rate hostel meals.", role: "", methods: ["Go"], outcome: "", image: null, url: "", repoUrl: "https://github.com/example/mess" },
        { title: "Weather station", summary: "Charts a sensor kit.", role: "", methods: ["Python"], outcome: "", image: null, url: "", repoUrl: "" },
      ] }),
      createBlock("skills", "Skills", { groups: [{ name: "Languages", items: ["Go", "SQL", "Python", "TypeScript"] }, { name: "Tools", items: ["Git", "Docker"] }] }),
      createBlock("contact", "Contact", { message: "I am looking for a summer internship.", showEmail: true }),
    ],
  };
}

interface Row { scenario: string; side: "before" | "after"; kind: string; record: UsageRecord; note: string }
const rows: Row[] = [];

async function chat(scenario: string, side: "before" | "after", doc: PortfolioDoc, text: string, opts: { selectedFacetId?: string } = {}) {
  const plan: ChatContextPlan = planChatContext({ text, doc, selectedFacetId: opts.selectedFacetId, hasAttachments: false, hasResume: false });
  const after = side === "after";
  const system = after ? systemPromptFor(plan) : systemPrompt().replace(SET_LAYOUT, "");
  const messages = turnMessages({ doc, messages: [{ role: "user", text }], attachments: [], published: false, selectedFacetId: opts.selectedFacetId, focus: after && plan.focus ? new Set(plan.focus) : undefined });
  const id = modelChain()[0];
  const meter = createMeter("chat-turn", id);
  const started = Date.now();
  const chars = system.length + messages.reduce((n, m) => n + m.content.length, 0);
  try {
    const result = streamText({ model: model(id), instructions: system, messages, output: Output.object({ schema: turnSchema }), maxOutputTokens: 4000, temperature: 0.3, maxRetries: 1 });
    for await (const _ of result.partialOutputStream) void _;
    await result.output;
    meter.note(chars, await Promise.resolve((result as unknown as { totalUsage?: unknown }).totalUsage), Date.now() - started);
  } catch (e) {
    meter.fail(chars, Date.now() - started);
    rows.push({ scenario, side, kind: "chat", record: meter.finish({ intent: after ? plan.intent : "legacy", model: id }), note: `failed: ${String((e as Error).message).slice(0, 80)}` });
    return;
  }
  rows.push({ scenario, side, kind: "chat", record: meter.finish({ intent: after ? plan.intent : "legacy", model: id }), note: `system ${system.length} chars` });
}

async function design(scenario: string, side: "before" | "after", doc: PortfolioDoc, type: string, wishes: string) {
  const modelId = regenerateModelId();
  const meter = createMeter("design-regenerate", modelId);
  const generate: Generate = async (instructions, prompt, options) => {
    const { text } = await meter.track(instructions.length + prompt.length, () => generateText({ model: model(modelId), instructions, prompt, temperature: options?.temperature ?? 0.6, maxOutputTokens: 3000, maxRetries: 1 }));
    return text;
  };
  const block = doc.blocks.find((b) => b.type === type)!;
  const result = await regenerateSection(doc, block, generate, { text: false, design: true, wishes, skills: side === "after" });
  const m = result.ok ? result.metrics : undefined;
  const after = result.ok && result.patches[0]?.after as { variant?: string } | undefined;
  rows.push({ scenario, side, kind: "design", record: meter.finish({ loadedSkillIds: m?.loadedSkillIds, fallback: m?.fallback, intent: m?.intent }), note: result.ok ? `layout ${after && after.variant ? after.variant : "unchanged"}` : `failed ${result.error.slice(0, 60)}` });
}

test("benchmark: the same requests before and after Phase 3", async () => {
  const doc = portfolio();
  const hero = doc.blocks.find((b) => b.type === "hero")!;
  const empty: PortfolioDoc = { ...doc, profile: { ...doc.profile, name: "", headline: "", bio: "" }, blocks: doc.blocks.filter((b) => b.type === "hero" || b.type === "contact") };
  const build = "Build my portfolio. I am a mechanical engineer with three years at Acme designing gearboxes and fixtures.";
  for (const side of ["before", "after"] as const) {
    await chat("General chat", side, doc, "What can you do for me?");
    await chat("Hero content edit", side, doc, "Make my headline shorter and punchier", { selectedFacetId: hero.id });
    await chat("Multi-section design request", side, doc, "Change the layout of my projects and skills to something more visual");
    await chat("Full portfolio generation", side, empty, build);
    await design("Hero design regeneration", side, doc, "hero", "");
    await design("Projects layout change", side, doc, "projects", "use the featured layout");
    await design("Contact layout change", side, doc, "contact", "make the closing section more prominent");
  }
  writeFileSync(OUT, JSON.stringify(rows, null, 2));
  const fmt = (r: Row) => `${r.scenario.padEnd(30)} ${r.side.padEnd(7)} calls ${r.record.calls}  in ${String(r.record.tokens.input ?? "-").padStart(5)}  out ${String(r.record.tokens.output ?? "-").padStart(5)}  total ${String(r.record.tokens.total ?? "-").padStart(5)}  ${r.record.tokens.source}  ${String(r.record.latencyMs ?? "-").padStart(6)} ms  ${r.note}`;
  console.log(rows.map(fmt).join("\n"));
}, 900_000);
