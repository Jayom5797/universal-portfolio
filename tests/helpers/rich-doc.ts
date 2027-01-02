import { readFileSync } from "node:fs";
import path from "node:path";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { ROOT } from "../../scripts/lib/skills-build.mjs";
/** The fictional sample data of a section, from its skill folder. */
export const sample = (folder: string): { data: Record<string, unknown>; profile?: Record<string, unknown> } => JSON.parse(readFileSync(path.join(ROOT, `skills/sections/${folder}/examples/sample-data.json`), "utf8"));
export const TYPE_FOLDER: Record<string, string> = { caseStudy: "case-study" };
const PROFILE = {
  name: "Aarav Mehta", headline: "Builds and designs things", bio: "I build careful software and I like clear interfaces. Most of my work is small teams and long-lived products.\n\nI write about what I learn.",
  location: "Pune, India", email: "aarav@example.com", avatar: null,
  links: [{ label: "GitHub", url: "https://github.com/example" }, { label: "Writing", url: "https://example.com/writing" }],
};
/** A portfolio with real sample content in the sections most people have. The content is fictional. */
export function richDoc(types: string[] = ["hero", "about", "skills", "projects", "experience", "gallery", "testimonials", "contact"], overrides: Partial<PortfolioDoc> = {}): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, ...PROFILE },
    blocks: types.map((t) => createBlock(t, t === "hero" ? "" : undefined, sample(TYPE_FOLDER[t] ?? t).data)),
    ...overrides,
  } as PortfolioDoc;
}
