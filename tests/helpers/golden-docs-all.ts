import { readFileSync } from "node:fs";
import path from "node:path";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { ROOT } from "../../scripts/lib/skills-build.mjs";

/** The section types whose default markup is recorded in tests/fixtures/golden/default-sections-all.json. Projects and contact have their own file. */
export const GOLDEN_SECTIONS: { type: string; folder: string }[] = [
  "hero", "about", "text", "skills", "caseStudy", "experience", "education", "achievements", "repos", "equipment", "model3d", "gallery", "document", "chart", "publications", "resources", "testimonials", "links",
].map((type) => ({ type, folder: type === "caseStudy" ? "case-study" : type }));

export type Sample = { section: string; title: string; data: Record<string, unknown>; profile?: Record<string, unknown> };
export const readSample = (folder: string): Sample => JSON.parse(readFileSync(path.join(ROOT, `skills/sections/${folder}/examples/sample-data.json`), "utf8"));

/**
 * One document per section: the section's fictional sample, and the section with its default (empty) data. The
 * recorded HTML of these was captured from the renderers before layouts existed, so a test can check that the default
 * layout of every section still draws exactly what it drew before.
 */
export function goldenDocsAll(): Record<string, PortfolioDoc> {
  const base = docFromPreset("blank", false);
  const profile = { ...base.profile, name: "Aarav Mehta", email: "aarav@example.com", location: "Pune, India", links: [{ label: "GitHub", url: "https://github.com/example" }, { label: "Site", url: "https://aarav.example.com/about" }] };
  const out: Record<string, PortfolioDoc> = {};
  for (const { type, folder } of GOLDEN_SECTIONS) {
    const s = readSample(folder);
    const withProfile = { ...base, profile: { ...profile, ...(s.profile ?? {}) } } as PortfolioDoc;
    out[`${type}Sample`] = { ...withProfile, blocks: [createBlock(type, type === "hero" ? "" : undefined, s.data)] };
    out[`${type}Empty`] = { ...base, profile, blocks: [createBlock(type, type === "hero" ? "" : undefined)] };
  }
  // The hero has two layouts in its own data and draws differently with and without a photo.
  const hero = readSample("hero");
  const heroDoc = (layout: string, avatar: boolean): PortfolioDoc => ({ ...base, profile: { ...profile, ...(hero.profile ?? {}), avatar: avatar ? (hero.profile as { avatar: never }).avatar : null } as never, blocks: [createBlock("hero", "", { ...hero.data, layout })] });
  out.heroSplitAvatar = heroDoc("split", true);
  out.heroSplitNoAvatar = heroDoc("split", false);
  out.heroCenterAvatar = heroDoc("center", true);
  out.heroCenterNoAvatar = heroDoc("center", false);
  return out;
}
