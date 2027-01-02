import {
  CATEGORY_DIR, FOUNDATION_FOLDERS, LIMITS, NAME_PART, SAMPLE_PREFIX, aiDecision, checkOverrides, configSchemaFor, manifestSchema, sampleFile, skillMetadata, variantFile,
} from "../../src/lib/skills/schemas.mjs";

/**
 * @typedef {{ file: string, data: unknown }} JsonFile
 * @typedef {{ dir: string, skillMd: string | null, metadata: unknown, config?: unknown, variants: JsonFile[], examples: JsonFile[] }} SkillFolder
 * @typedef {{ manifest: unknown, main: { text: string }, skills: SkillFolder[], stray?: string[], readErrors?: string[], sourceFiles?: { path: string, text: string }[] }} SkillTree
 * @typedef {{ heading: string, text: string }} MdSection
 * @typedef {{ ok: true, front: Record<string, string>, body: string, preamble: string, sections: MdSection[] } | { ok: false, error: string }} ParsedMd
 * @typedef {import("zod").infer<typeof import("../../src/lib/skills/schemas.mjs").skillMetadata>} SkillMeta
 * @typedef {import("zod").infer<typeof import("../../src/lib/skills/schemas.mjs").variantFile>} VariantFile
 * @typedef {{ where: string, meta: SkillMeta, md: { body: string, sections: MdSection[] }, variants: VariantFile[] }} ParsedSkill
 */
/**
 * Checks of a whole skill tree that have to see every skill at once: unique ids, dependencies, references, headings,
 * sizes and repeated instructions. Pure: it takes the tree as data (see skills-build.mjs for reading it from disk),
 * so the tests can feed it broken trees.
 */

export const normalizeText = (s) => String(s).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

/** Headings every SKILL.md must have, by category. The section list is the one the project agreed for section skills. */
export const REQUIRED_HEADINGS = {
  section: ["Purpose", "When to use", "Inputs", "Variant selection", "Content rules", "Visual hierarchy", "Responsive behavior", "Accessibility", "Design contract", "Failure conditions", "Fallback behavior", "Expected output"],
  other: ["Purpose", "When to use", "Rules", "Failure conditions", "Fallback behavior"],
  main: ["Role", "Workflow", "Output", "Never"],
};

/**
 * Splits a SKILL.md into front matter (name, description), and its `## ` sections.
 * @param {string} raw
 * @returns {ParsedMd}
 */
export function parseSkillMd(raw) {
  const text = normalizeText(raw);
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { ok: false, error: "missing front matter (--- name and description ---)" };
  const front = {};
  for (const line of m[1].split("\n")) {
    if (!line.trim()) continue;
    const i = line.indexOf(":");
    if (i < 1) return { ok: false, error: `front matter line is not "key: value": ${line.slice(0, 60)}` };
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (value.startsWith('"')) {
      try { value = JSON.parse(value); } catch { return { ok: false, error: `front matter value of "${key}" is not valid JSON text` }; }
    }
    if (!["name", "description"].includes(key)) return { ok: false, error: `front matter has an unknown key "${key}"` };
    front[key] = value;
  }
  const body = text.slice(m[0].length).trim();
  const sections = [];
  const preamble = [];
  let current = null;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    const h = !fenced ? line.match(/^## (.+?)\s*$/) : null;
    if (h) { current = { heading: h[1], lines: [] }; sections.push(current); continue; }
    (current ? current.lines : preamble).push(line);
  }
  return { ok: true, front, body, preamble: preamble.join("\n").trim(), sections: sections.map((s) => ({ heading: s.heading, text: s.lines.join("\n").trim() })) };
}

const ok = (r) => r.success;
const first = (r) => { const i = r.error.issues[0]; return `${i.path.join(".") || "(root)"}: ${i.message}`; };

/** Normalised instruction lines worth comparing across skills (long enough to be an instruction, not inside a code block). */
function instructionLines(body) {
  const lines = [];
  let fenced = false;
  for (const raw of normalizeText(body).split("\n")) {
    if (/^```/.test(raw)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const line = raw.replace(/^\s*(?:[-*]|\d+\.)\s+/, "").replace(/\s+/g, " ").trim().toLowerCase();
    if (line.length >= 40 && !line.startsWith("#")) lines.push(line);
  }
  return lines;
}

/**
 * @param {SkillTree} tree
 * @returns {{ errors: string[], warnings: string[], parsed: ParsedSkill[] }}
 */
export function validateSkillTree(tree) {
  const errors = [];
  const warnings = [];
  const fail = (where, msg) => errors.push(`${where}: ${msg}`);

  for (const e of tree.readErrors ?? []) errors.push(e);
  for (const s of tree.stray ?? []) fail(s, "is not part of a skill (skills live in skills/<category>/<name>/ with SKILL.md, metadata.json, variants/ and examples/)");

  const manifestResult = manifestSchema.safeParse(tree.manifest);
  if (!ok(manifestResult)) fail("skills/manifest.json", first(manifestResult));
  const manifest = ok(manifestResult) ? manifestResult.data : null;

  // The main skill
  const main = parseSkillMd(tree.main.text);
  const where0 = "src/lib/skills/main/SKILL.md";
  if (!main.ok) fail(where0, main.error);
  else {
    if (main.front.name !== "design-director") fail(where0, 'front matter name must be "design-director"');
    if (!main.front.description) fail(where0, "front matter needs a description");
    if (main.body.length > LIMITS.mainChars) fail(where0, `is ${main.body.length} characters, over the limit of ${LIMITS.mainChars}. Keep the main skill to orchestration`);
    for (const h of REQUIRED_HEADINGS.main) if (!main.sections.some((s) => s.heading.toLowerCase() === h.toLowerCase())) fail(where0, `missing the "${h}" section`);
  }

  const ids = new Map();
  const variantIds = new Map();
  const parsed = [];

  for (const skill of tree.skills) {
    const where = `skills/${skill.dir}`;
    const parts = skill.dir.split("/");
    const categoryDir = parts[0];
    const folder = parts[1];
    const category = Object.keys(CATEGORY_DIR).find((c) => CATEGORY_DIR[c] === categoryDir);
    if (parts.length !== 2 || !category || !NAME_PART.test(folder ?? "")) { fail(where, "must be skills/<category folder>/<lowercase-name>"); continue; }

    const md = skill.skillMd === null ? null : parseSkillMd(skill.skillMd);
    if (!md) { fail(where, "has no SKILL.md"); continue; }
    if (!md.ok) { fail(`${where}/SKILL.md`, md.error); continue; }

    const metaResult = skillMetadata.safeParse(skill.metadata);
    if (!ok(metaResult)) { fail(`${where}/metadata.json`, first(metaResult)); continue; }
    const meta = metaResult.data;

    const expected = `${category}.${folder}`;
    if (meta.id !== expected) fail(`${where}/metadata.json`, `id must be "${expected}" (the category and folder name), not "${meta.id}"`);
    if (meta.category !== category) fail(`${where}/metadata.json`, `category must be "${category}" for a skill in skills/${categoryDir}/`);
    if (ids.has(meta.id)) fail(`${where}/metadata.json`, `id "${meta.id}" is already used by ${ids.get(meta.id)}`);
    ids.set(meta.id, where);

    if (md.front.name !== meta.id) fail(`${where}/SKILL.md`, `front matter name must equal the id "${meta.id}"`);
    if (md.front.description !== meta.description) fail(`${where}/SKILL.md`, "front matter description must equal the description in metadata.json");
    if (md.body.length > LIMITS.skillChars) fail(`${where}/SKILL.md`, `is ${md.body.length} characters, over the limit of ${LIMITS.skillChars}`);
    const required = category === "section" ? REQUIRED_HEADINGS.section : REQUIRED_HEADINGS.other;
    const seen = new Set();
    for (const s of md.sections) {
      const k = s.heading.toLowerCase();
      if (seen.has(k)) fail(`${where}/SKILL.md`, `the "${s.heading}" section appears twice`);
      seen.add(k);
      if (!s.text) fail(`${where}/SKILL.md`, `the "${s.heading}" section is empty`);
    }
    for (const h of required) if (!seen.has(h.toLowerCase())) fail(`${where}/SKILL.md`, `missing the "${h}" section`);

    // What it applies to must be something the app really has.
    if (manifest) {
      for (const s of meta.appliesTo.sections) if (s !== "*" && !manifest.sections.includes(s)) fail(`${where}/metadata.json`, `appliesTo.sections has "${s}", which is not a section type in manifest.json`);
      for (const p of meta.appliesTo.professions) if (p !== "*" && !manifest.professions.includes(p)) fail(`${where}/metadata.json`, `appliesTo.professions has "${p}", which is not in manifest.json`);
      for (const d of meta.appliesTo.directions) if (d !== "*" && !manifest.directions.includes(d)) fail(`${where}/metadata.json`, `appliesTo.directions has "${d}", which is not in manifest.json`);
    }
    // Deterministic configuration: the direction, profession, foundation and motion skills each carry a config.json the app reads.
    const schema = configSchemaFor(category, folder);
    let config;
    if (schema) {
      if (skill.config === undefined) fail(where, "needs a config.json (the configuration the app reads)");
      else { const r = schema.safeParse(skill.config); if (!ok(r)) fail(`${where}/config.json`, first(r)); else config = r.data; }
    } else if (category === "foundation") fail(where, `"${folder}" is not a foundation the app supports (${FOUNDATION_FOLDERS.join(", ")})`);
    else if (skill.config !== undefined) fail(`${where}/config.json`, `a ${category} skill has no config.json`);
    if (meta.checks && category !== "quality") fail(`${where}/metadata.json`, "only quality skills list checks");
    if (category === "quality" && !meta.checks?.length) fail(`${where}/metadata.json`, "a quality skill lists the checks it really runs");
    if (category === "section" && meta.appliesTo.sections.includes("*")) fail(`${where}/metadata.json`, 'a section skill must name its section types, not "*"');

    // Variants
    const variants = [];
    for (const v of skill.variants) {
      const vw = `${where}/variants/${v.file}`;
      const r = variantFile.safeParse(v.data);
      if (!ok(r)) { fail(vw, first(r)); continue; }
      const variant = r.data;
      const part = v.file.replace(/\.json$/, "");
      if (variant.id !== `${folder}.${part}`) fail(vw, `id must be "${folder}.${part}" (the skill folder and the file name)`);
      if (variantIds.has(variant.id)) fail(vw, `variant id "${variant.id}" is already used by ${variantIds.get(variant.id)}`);
      variantIds.set(variant.id, vw);
      if (JSON.stringify(v.data).length > LIMITS.variantChars) fail(vw, `is over ${LIMITS.variantChars} characters`);
      if (manifest) {
        const renderer = manifest.renderers[variant.renderer.component];
        if (!renderer) fail(vw, `renderer "${variant.renderer.component}" is not a supported renderer in manifest.json`);
        else {
          if (!meta.appliesTo.sections.includes(variant.renderer.component)) fail(vw, `renderer "${variant.renderer.component}" is not one of the section types this skill applies to`);
          // A layout kept in design.variant is named by its own id, so the renderer can never draw a different one.
          if (renderer.storedIn === "design.variant") {
            if (Object.keys(variant.renderer.config).join() !== "variant" || variant.renderer.config.variant !== variant.id) fail(vw, `renderer config must be {"variant": "${variant.id}"} (this layout is stored in design.variant)`);
          }
          for (const [k, val] of Object.entries(variant.renderer.config)) {
            const allowed = renderer.config[k];
            if (!allowed) fail(vw, `renderer "${variant.renderer.component}" has no setting "${k}"`);
            else if (!allowed.includes(val)) fail(vw, `renderer setting ${k}="${val}" is not supported (use ${allowed.join(", ")})`);
          }
        }
      }
      variants.push(variant);
    }
    if (variants.length === 0) {
      if (meta.fallbackVariant !== null) fail(`${where}/metadata.json`, "fallbackVariant must be null when the skill has no variants");
      if (category === "section") fail(where, "a section skill needs at least one variant in variants/");
    } else if (!variants.some((v) => v.id === meta.fallbackVariant)) {
      fail(`${where}/metadata.json`, `fallbackVariant "${meta.fallbackVariant}" is not one of this skill's variants`);
    }
    if (category !== "section" && variants.length) fail(where, "only section skills have variants");

    // Examples must be real decisions the validator would accept.
    if (category === "section" && !skill.examples.some((e) => !e.file.startsWith(SAMPLE_PREFIX))) fail(where, "a section skill needs examples/example.json");
    for (const e of skill.examples) {
      const ew = `${where}/examples/${e.file}`;
      if (e.file.startsWith(SAMPLE_PREFIX)) {
        const s = sampleFile.safeParse(e.data);
        if (!ok(s)) fail(ew, first(s));
        else {
          if (!meta.appliesTo.sections.includes(s.data.section)) fail(ew, `section "${s.data.section}" is not one this skill applies to`);
          if (JSON.stringify(e.data).length > LIMITS.sampleChars) fail(ew, `is over ${LIMITS.sampleChars} characters`);
        }
        continue;
      }
      const r = aiDecision.safeParse(e.data);
      if (!ok(r)) { fail(ew, first(r)); continue; }
      const variant = variants.find((v) => v.id === r.data.variantId);
      if (!variant) { fail(ew, `variantId "${r.data.variantId}" is not a variant of this skill`); continue; }
      if (!meta.appliesTo.sections.includes(r.data.section)) fail(ew, `section "${r.data.section}" is not one this skill applies to`);
      const { problems } = checkOverrides(variant.allowedOverrides, r.data.overrides);
      for (const p of problems) fail(ew, p);
    }

    parsed.push({ where, meta, md, variants, config, category, folder });
  }

  // Dependencies
  const byId = new Map(parsed.map((p) => [p.meta.id, p]));
  for (const p of parsed) {
    for (const dep of p.meta.dependencies) {
      if (dep === p.meta.id) fail(`${p.where}/metadata.json`, "a skill cannot depend on itself");
      else if (!byId.has(dep)) fail(`${p.where}/metadata.json`, `dependency "${dep}" does not exist`);
      else if (!["quality", "foundation"].includes(byId.get(dep).meta.category)) fail(`${p.where}/metadata.json`, `dependency "${dep}" must be a quality or foundation skill (shared rules), not a ${byId.get(dep).meta.category} skill`);
    }
  }
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "open") { fail("dependencies", `circular reference: ${[...trail, id].join(" -> ")}`); return; }
    state.set(id, "open");
    for (const dep of byId.get(id)?.meta.dependencies ?? []) if (byId.has(dep)) visit(dep, [...trail, id]);
    state.set(id, "done");
  };
  for (const id of [...byId.keys()].sort()) visit(id, []);

  if (manifest) crossCheck(parsed, manifest, fail);
  // The same instruction must not be written in two places.
  const owners = new Map();
  const sources = [];
  if (main.ok) sources.push({ name: "main skill", body: main.body });
  for (const p of parsed) sources.push({ name: p.meta.id, body: p.md.body });
  for (const src of sources) {
    for (const line of new Set(instructionLines(src.body))) {
      if (owners.has(line) && owners.get(line) !== src.name) fail("duplicated instruction", `"${line.slice(0, 70)}..." appears in both ${owners.get(line)} and ${src.name}. Keep it in one shared skill`);
      else owners.set(line, src.name);
    }
  }

  return { errors, warnings, parsed };
}

/**
 * Checks that the configurations of the direction, profession, foundation and motion skills agree with each other and with
 * the section skills: every name a config uses is a real thing, and nothing is left without a counterpart.
 */
function crossCheck(parsed, manifest, fail) {
  const by = (category) => parsed.filter((p) => p.category === category);
  const names = (category) => new Set(by(category).map((p) => p.folder));
  const found = (category, folder) => by(category).find((p) => p.folder === folder)?.config;
  const variantIds = new Map();
  for (const s of by("section")) for (const t of s.meta.appliesTo.sections) variantIds.set(t, new Set(s.variants.map((v) => v.id)));
  const allVariants = new Set([...variantIds.values()].flatMap((s) => [...s]));
  const directions = names("design-direction");
  const professions = names("profession");
  const motions = names("motion");
  const rhythm = found("foundation", "rhythm");
  const images = found("foundation", "image-treatment");
  const typography = found("foundation", "typography");
  const composition = found("foundation", "composition");
  const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  if (!same(new Set(manifest.directions), directions)) fail("skills/manifest.json", `directions must be exactly the design-direction skills (${[...directions].sort().join(", ")})`);
  if (!same(new Set(manifest.professions), professions)) fail("skills/manifest.json", `professions must be exactly the profession skills (${[...professions].sort().join(", ")})`);
  const layoutOk = (where, section, id) => { if (!variantIds.get(section)?.has(id)) fail(where, `"${id}" is not a layout of the "${section}" section`); };
  const seenKeyword = new Map();
  const keyword = (where, k) => { if (seenKeyword.has(k)) fail(where, `the keyword "${k}" is also used by ${seenKeyword.get(k)}, so a request could not tell them apart`); else seenKeyword.set(k, where); };
  for (const p of by("design-direction")) {
    const w = `${p.where}/config.json`;
    const c = p.config;
    if (!c) continue;
    for (const t of c.themes) if (!manifest.themes.includes(t)) fail(w, `theme "${t}" is not in manifest.json`);
    if (rhythm && !rhythm.patterns[c.rhythm]) fail(w, `rhythm "${c.rhythm}" is not a pattern of foundation.rhythm`);
    if (images && !images.treatments[c.image]) fail(w, `image "${c.image}" is not a treatment of foundation.image-treatment`);
    if (!motions.has(c.motion)) fail(w, `motion "${c.motion}" is not a motion skill`);
    for (const m of c.avoid.motion) if (!motions.has(m)) fail(w, `avoid.motion "${m}" is not a motion skill`);
    if (c.avoid.motion.includes(c.motion)) fail(w, "the direction's own motion is also in avoid.motion");
    if (c.headingFont && typography && !typography.headingFonts.includes(c.headingFont)) fail(w, `heading font "${c.headingFont}" is not allowed by foundation.typography`);
    if (c.avoid.accents.includes(c.accents[0])) fail(w, "the first recommended accent is also avoided");
    if (c.avoid.modes.includes(c.modes[0])) fail(w, "the first recommended mode is also avoided");
    for (const [section, ids] of Object.entries(c.layouts)) {
      if (!manifest.sections.includes(section)) fail(w, `"${section}" is not a section type`);
      for (const id of ids) layoutOk(w, section, id);
    }
    for (const id of c.avoid.layouts) if (!allVariants.has(id)) fail(w, `avoid.layouts "${id}" is not a layout`);
    for (const [section, ids] of Object.entries(c.layouts)) for (const id of ids) if (c.avoid.layouts.includes(id)) fail(w, `"${id}" is both preferred and avoided for ${section}`);
    for (const k of c.keywords) keyword(w, k);
  }
  const seenPreset = new Map();
  for (const p of by("profession")) {
    const w = `${p.where}/config.json`;
    const c = p.config;
    if (!c) continue;
    for (const s of c.sections) if (!manifest.sections.includes(s)) fail(w, `"${s}" is not a section type`);
    for (const s of c.priorities) if (!c.sections.includes(s)) fail(w, `priority "${s}" is not among the profession's sections`);
    for (const [section, id] of Object.entries(c.layouts)) layoutOk(w, section, id);
    for (const d of c.directions) if (!directions.has(d)) fail(w, `direction "${d}" is not a design-direction skill`);
    for (const [from, to] of Object.entries(c.fallbacks)) if (!c.sections.includes(from) || !c.sections.includes(to)) fail(w, `fallback ${from} -> ${to} must name two of the profession's sections`);
    for (const id of c.presetIds) { if (seenPreset.has(id)) fail(w, `template "${id}" is also used by ${seenPreset.get(id)}`); else seenPreset.set(id, p.folder); }
    for (const k of c.keywords) keyword(w, k);
  }
  if (composition) {
    for (const id of allVariants) if (!composition.shapes[id]) fail("skills/foundations/composition/config.json", `layout "${id}" has no composition shape`);
    for (const id of Object.keys(composition.shapes)) if (!allVariants.has(id)) fail("skills/foundations/composition/config.json", `"${id}" is not a layout`);
  }
  for (const p of by("foundation")) if (p.folder === "rhythm" && p.config) for (const [id, pat] of Object.entries(p.config.patterns)) if (!pat.cycle.length) fail(p.where, `rhythm pattern "${id}" is empty`);
}
