import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORY_DIR, LIMITS, SKILLS_SCHEMA_VERSION } from "../../src/lib/skills/schemas.mjs";
import { normalizeText, parseSkillMd, validateSkillTree } from "./skills-validate.mjs";

/**
 * Reads skills/ and the main skill from disk, validates them, and renders the generated files. Everything the app needs
 * at run time is compiled into src/lib/skills/generated/, so a deployed server never reads the skills folder.
 * The output is deterministic: sorted, line endings normalised to LF, and no timestamps.
 */

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TOP_FILES = new Set(["README.md", "INDEX.md", "catalog.json", "baseline.json", "manifest.json"]);
const MAIN_PATH = "src/lib/skills/main/SKILL.md";

export const GENERATED = {
  catalogJson: "skills/catalog.json",
  index: "skills/INDEX.md",
  clientCatalog: "src/lib/skills/generated/catalog.generated.ts",
  configs: "src/lib/skills/generated/config.generated.ts",
  tokens: "src/lib/skills/generated/tokens.generated.ts",
  serverRegistry: "src/lib/skills/generated/registry.generated.ts",
  variantIndex: "src/lib/skills/generated/variants.generated.ts",
};

const rel = (p) => p.split(path.sep).join("/");

function readJson(file, label, readErrors) {
  try {
    return JSON.parse(normalizeText(readFileSync(file, "utf8")));
  } catch (e) {
    readErrors.push(`${label}: is not valid JSON (${String(e.message).slice(0, 80)})`);
    return undefined;
  }
}

/**
 * Reads the skill tree. Anything that is not part of a skill is reported as stray, so stray files cannot hide.
 * @param {string} [root]
 * @returns {import("./skills-validate.mjs").SkillTree & { stray: string[], readErrors: string[], sourceFiles: { path: string, text: string }[] }}
 */
export function readTree(root = ROOT) {
  const skillsDir = path.join(root, "skills");
  /** @type {string[]} */
  const stray = [];
  /** @type {string[]} */
  const readErrors = [];
  /** @type {{ path: string, text: string }[]} */
  const sourceFiles = [];
  /** @type {import("./skills-validate.mjs").SkillFolder[]} */
  const skills = [];
  const keep = (p, text) => sourceFiles.push({ path: p, text });

  const manifestFile = path.join(skillsDir, "manifest.json");
  let manifest;
  if (existsSync(manifestFile)) {
    manifest = readJson(manifestFile, "skills/manifest.json", readErrors);
    keep("skills/manifest.json", normalizeText(readFileSync(manifestFile, "utf8")));
  } else readErrors.push("skills/manifest.json: is missing");

  const mainFile = path.join(root, MAIN_PATH);
  const mainText = existsSync(mainFile) ? normalizeText(readFileSync(mainFile, "utf8")) : "";
  if (!existsSync(mainFile)) readErrors.push(`${MAIN_PATH}: is missing`);
  keep(MAIN_PATH, mainText);

  const categoryDirs = Object.values(CATEGORY_DIR);
  for (const entry of readdirSync(skillsDir).sort()) {
    const full = path.join(skillsDir, entry);
    if (!statSync(full).isDirectory()) { if (!TOP_FILES.has(entry)) stray.push(`skills/${entry}`); continue; }
    if (!categoryDirs.includes(entry)) { stray.push(`skills/${entry}/`); continue; }
    for (const name of readdirSync(full).sort()) {
      const dir = path.join(full, name);
      if (!statSync(dir).isDirectory()) { stray.push(`skills/${entry}/${name}`); continue; }
      /** @type {import("./skills-validate.mjs").SkillFolder} */
      const skill = { dir: `${entry}/${name}`, skillMd: null, metadata: undefined, variants: [], examples: [] };
      for (const item of readdirSync(dir).sort()) {
        const f = path.join(dir, item);
        const label = `skills/${skill.dir}/${item}`;
        if (statSync(f).isDirectory()) {
          if (item !== "variants" && item !== "examples") { stray.push(`${label}/`); continue; }
          for (const v of readdirSync(f).sort()) {
            const vf = path.join(f, v);
            if (!v.endsWith(".json") || statSync(vf).isDirectory()) { stray.push(`${label}/${v}`); continue; }
            const text = normalizeText(readFileSync(vf, "utf8"));
            keep(`${label}/${v}`, text);
            (item === "variants" ? skill.variants : skill.examples).push({ file: v, data: readJson(vf, `${label}/${v}`, readErrors) });
          }
        } else if (item === "config.json") {
          skill.config = readJson(f, label, readErrors);
          keep(label, normalizeText(readFileSync(f, "utf8")));
        } else if (item === "SKILL.md") {
          skill.skillMd = normalizeText(readFileSync(f, "utf8"));
          keep(label, skill.skillMd);
        } else if (item === "metadata.json") {
          skill.metadata = readJson(f, label, readErrors);
          keep(label, normalizeText(readFileSync(f, "utf8")));
        } else stray.push(label);
      }
      skills.push(skill);
    }
  }
  return { manifest, main: { text: mainText }, skills, stray, readErrors, sourceFiles };
}

export function hashSources(sourceFiles) {
  const h = createHash("sha256");
  for (const f of [...sourceFiles].sort((a, b) => (a.path < b.path ? -1 : 1))) h.update(`${f.path}\0${normalizeText(f.text)}\0`);
  return h.digest("hex").slice(0, 16);
}

const json = (v) => JSON.stringify(v, null, 2);
const sortBy = (list, key) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

/**
 * Validates the tree and renders the four generated files. Returns errors instead of files when anything is wrong.
 * @param {import("./skills-validate.mjs").SkillTree} tree
 */
export function render(tree) {
  const { errors, warnings, parsed } = validateSkillTree(tree);
  const sourceHash = hashSources(tree.sourceFiles ?? []);
  if (errors.length) return { errors, warnings, files: null, sourceHash, catalog: null };

  const skills = sortBy(parsed, (p) => p.meta.id);
  const catalog = skills.map((p) => ({
    id: p.meta.id, name: p.meta.name, category: p.meta.category, version: p.meta.version, description: p.meta.description,
    path: p.where,
    sections: p.meta.appliesTo.sections, professions: p.meta.appliesTo.professions, directions: p.meta.appliesTo.directions,
    required: p.meta.inputs.required, optional: p.meta.inputs.optional,
    dependencies: p.meta.dependencies, fallbackVariant: p.meta.fallbackVariant,
    variants: sortBy(p.variants, (v) => v.id).map((v) => ({
      id: v.id, name: v.name, summary: v.summary, whenToUse: v.whenToUse, renderer: v.renderer,
      ...(v.legacyLayout ? { legacyLayout: v.legacyLayout } : {}), defaults: v.defaults, allowedOverrides: v.allowedOverrides, requires: v.requires,
    })),
  }));
  for (const e of catalog) {
    if (JSON.stringify(e).length > LIMITS.catalogEntryChars) errors.push(`${e.id}: its catalog entry is over ${LIMITS.catalogEntryChars} characters`);
  }
  if (errors.length) return { errors, warnings, files: null, sourceHash, catalog: null };

  const withoutPath = (e) => { const copy = { ...e }; delete copy.path; return copy; };
  // The browser only ever needs the section skills: their layout menus. The other 60 skills (directions, professions, foundations,
  // motion, quality) reach the server registry, and the editor reads their names and configuration from config.generated.ts.
  const clientCatalog = catalog.filter((e) => e.category === "section").map(withoutPath);
  const serverOnlySkills = catalog.filter((e) => e.category !== "section").map(withoutPath);
  const header = (extra) => `// Generated by scripts/build-skills.mjs from skills/ and src/lib/skills/main/SKILL.md. Do not edit: run \`npm run skills:build\`.\n// ${extra}\n`;

  const mainParsed = parseSkillMd(tree.main.text);
  const mainBody = mainParsed.ok ? mainParsed.body : "";
  // What drawing a portfolio needs to know: each section's layout ids, its default, and the layouts older data.layout values stand for.
  // It is small on purpose, so the page renderer does not load the whole catalog.
  const variantIndex = {};
  for (const e of catalog) {
    if (e.category !== "section") continue;
    const legacy = Object.fromEntries(e.variants.filter((v) => v.legacyLayout).map((v) => [v.legacyLayout, v.id]));
    for (const section of e.sections) variantIndex[section] = { fallback: e.fallbackVariant, variants: e.variants.map((v) => v.id), ...(Object.keys(legacy).length ? { legacy } : {}) };
  }
  // The deterministic configuration of the direction, profession, foundation and motion skills, for the code that plans a design.
  const grouped = { directions: {}, professions: {}, motions: {}, foundations: {} };
  const key = { "design-direction": "directions", profession: "professions", motion: "motions", foundation: "foundations" };
  for (const p of skills) if (key[p.category]) grouped[key[p.category]][p.folder] = { name: p.meta.name, description: p.meta.description, config: p.config };
  // The few tokens the page renderer needs, apart from the rest, so drawing a page never loads the full configuration.
  const imageTreatments = grouped.foundations["image-treatment"]?.config.treatments ?? {};
  const tokens = Object.fromEntries(Object.entries(grouped.directions).map(([id, d]) => [id, {
    tokens: d.config.tokens, ...(d.config.headingFont ? { headingFont: d.config.headingFont } : {}), image: imageTreatments[d.config.image], motion: d.config.motion,
  }]));
  // The editor's copy of a direction leaves out what only the renderer uses (already in tokens.generated.ts), so nothing is shipped twice.
  for (const d of Object.values(grouped.directions)) { const rest = { ...d.config }; delete rest.tokens; delete rest.headingFont; d.config = rest; }
  const registry = {};
  for (const p of skills) {
    registry[p.meta.id] = { chars: p.md.body.length, sections: p.md.sections.map((s) => [s.heading, s.text]) };
  }

  const index = [
    "# Skill index", "",
    `Generated by \`npm run skills:build\` from the skill folders. Do not edit. Source hash \`${sourceHash}\`.`,
    "This is a map for people. It is never sent to a model: a request loads only the skills it needs.", "",
    "| ID | Applies to | Variants | What it is for |", "|---|---|---|---|",
    ...catalog.map((e) => `| ${e.id} | ${e.sections.join(", ")} | ${e.variants.map((v) => v.id).join(", ") || "none"} | ${e.description} |`),
    "",
  ].join("\n");

  const files = {
    [GENERATED.catalogJson]: `${json({ schemaVersion: SKILLS_SCHEMA_VERSION, sourceHash, skills: catalog })}\n`,
    [GENERATED.index]: index,
    [GENERATED.clientCatalog]: `${header("Client-safe: names, ids and variant menus only. It holds no instruction text.")}import type { SkillCatalogEntry } from "../types";\n\nexport const SKILLS_SOURCE_HASH = ${JSON.stringify(sourceHash)};\n\n/** The section skills only. The other skills are in registry.generated.ts (server) and config.generated.ts (editor). */\nexport const catalog: readonly SkillCatalogEntry[] = ${json(clientCatalog)};\n`,
    [GENERATED.variantIndex]: `${header("Client-safe and small: the layout ids of each section and its default, for drawing a portfolio.")}export const variantIndex: Readonly<Record<string, { readonly fallback: string; readonly variants: readonly string[]; readonly legacy?: Readonly<Record<string, string>> }>> = ${json(variantIndex)};\n`,
    [GENERATED.configs]: `${header("Client-safe: the configuration of the direction, profession, foundation and motion skills. It holds no instruction text.")}export const configs = ${json(grouped)} as const;\n`,
    [GENERATED.tokens]: `${header("Client-safe and small: what the page renderer needs to draw a design direction.")}export const directionTokens: Readonly<Record<string, { readonly tokens: Readonly<Record<string, string>>; readonly headingFont?: string; readonly image: { readonly filter: string; readonly radius: string; readonly frame: string }; readonly motion: string }>> = ${json(tokens)};\nexport const motionIds: readonly string[] = ${json(Object.keys(grouped.motions).sort())};\n`,
    [GENERATED.serverRegistry]: `${header("Server-only: these are the instructions a model may be sent. Keep this file out of client bundles.")}import "server-only";\nimport type { SkillCatalogEntry } from "../types";\n\nexport const SKILLS_SOURCE_HASH = ${JSON.stringify(sourceHash)};\n\nexport const mainInstructions: string = ${JSON.stringify(mainBody)};\n\nexport const instructions: Record<string, { chars: number; sections: readonly (readonly [string, string])[] }> = ${json(registry)};\n\n/** Catalog entries of the skills that are not sections, for the loader. Sections are in catalog.generated.ts. */\nexport const otherSkills: readonly SkillCatalogEntry[] = ${json(serverOnlySkills)};\n`,
  };
  return { errors, warnings, files, sourceHash, catalog };
}

/** Reads, validates and writes the generated files. */
export function build(root = ROOT) {
  const out = render(readTree(root));
  if (!out.files) return out;
  for (const [file, text] of Object.entries(out.files)) {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text, "utf8");
  }
  return out;
}

/** The generated files that are missing or differ from what the sources produce now. Empty means up to date. */
export function staleFiles(root = ROOT) {
  const out = render(readTree(root));
  if (!out.files) return { errors: out.errors, stale: [] };
  const stale = [];
  for (const [file, text] of Object.entries(out.files)) {
    const target = path.join(root, file);
    if (!existsSync(target) || normalizeText(readFileSync(target, "utf8")) !== text) stale.push(rel(file));
  }
  return { errors: [], stale };
}
