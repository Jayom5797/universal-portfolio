import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getBlockDefinition, blockDefinitions } from "@/blocks/definitions";
import { VARIANT_COMPONENTS } from "@/components/portfolio/variants";
import { presets } from "@/lib/presets";
import { accentIds, blockDesign, themeIds } from "@/lib/schema";
import { DIRECTIONS, PROFESSIONS } from "@/lib/skills/config";
import { SPACING_SCALE } from "@/lib/skills/design-contract";
import { LIMITS, OVERRIDE_KEYS, OVERRIDE_SPEC } from "@/lib/skills/schemas.mjs";
import { GENERATED, ROOT, build, readTree, render, staleFiles } from "../scripts/lib/skills-build.mjs";
import { parseSkillMd, validateSkillTree } from "../scripts/lib/skills-validate.mjs";

const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const full = path.join(dir, n);
  return statSync(full).isDirectory() ? walk(full) : [full];
});
const folderOf = (type: string) => (type === "caseStudy" ? "case-study" : type);
const MANIFEST = JSON.parse(readFileSync(path.join(ROOT, "skills/manifest.json"), "utf8")) as { sections: string[]; directions: string[]; professions: string[] };
const FOUNDATIONS = ["color", "composition", "density", "grid", "hierarchy", "image-treatment", "responsive", "rhythm", "spacing", "typography"];
const MOTIONS = ["cinematic", "fade", "hover-glow", "hover-lift", "rise", "scale", "slide", "stagger", "still", "underline"];
const QUALITY = ["accessibility-contrast", "content-integrity", "content-overflow", "design-consistency", "layout-compatibility", "motion-safety", "performance-effects", "pinned-layouts", "responsive-behavior", "typography-consistency"];
/** Twenty section skills (one per section type), fifteen directions, fifteen professions, ten foundations, ten motions and ten quality skills. */
const EXPECTED_IDS = [
  ...MANIFEST.sections.map((s) => `section.${folderOf(s)}`),
  ...MANIFEST.directions.map((d) => `design-direction.${d}`),
  ...MANIFEST.professions.map((p) => `profession.${p}`),
  ...FOUNDATIONS.map((f) => `foundation.${f}`),
  ...MOTIONS.map((m) => `motion.${m}`),
  ...QUALITY.map((q) => `quality.${q}`),
].sort();const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join("/");

describe("the skill tree", () => {
  it("is valid", () => {
    const { errors } = validateSkillTree(readTree());
    expect(errors).toEqual([]);
  });

  it("has exactly the registered skills, with no placeholders", () => {
    const { parsed } = validateSkillTree(readTree());
    expect(EXPECTED_IDS).toHaveLength(80);
    expect(MANIFEST.sections).toHaveLength(20);
    expect(MANIFEST.directions).toHaveLength(15);
    expect(MANIFEST.professions).toHaveLength(15);
    expect(parsed.map((p: { meta: { id: string } }) => p.meta.id).sort()).toEqual(EXPECTED_IDS);
    // Every folder under skills/ belongs to a skill that has a SKILL.md.
    const dirs = walk(path.join(ROOT, "skills")).filter((f) => f.endsWith("SKILL.md"));
    expect(dirs).toHaveLength(EXPECTED_IDS.length);
  });

  it("keeps the main skill and every skill inside the size limits", () => {
    const tree = readTree();
    const main = parseSkillMd(tree.main.text);
    expect(main.ok && main.body.length).toBeLessThanOrEqual(LIMITS.mainChars);
    for (const s of tree.skills) {
      const md = parseSkillMd(s.skillMd ?? "");
      expect(md.ok && md.body.length, s.dir).toBeLessThanOrEqual(LIMITS.skillChars);
    }
  });
});

describe("generated files", () => {
  it("are up to date with their sources (run npm run skills:build if this fails)", () => {
    const { errors, stale } = staleFiles();
    expect(errors).toEqual([]);
    expect(stale).toEqual([]);
  });

  it("come out the same every time, in any file order, and on a machine that checks files out with CRLF line endings", () => {
    const tree = readTree();
    const a = render(tree);
    expect(a.files).not.toBeNull();
    const reversed = { ...tree, skills: [...tree.skills].reverse(), sourceFiles: [...tree.sourceFiles].reverse() };
    const crlf = (s: string) => s.replace(/\n/g, "\r\n");
    const windows = {
      ...tree,
      main: { text: crlf(tree.main.text) },
      skills: tree.skills.map((s) => ({ ...s, skillMd: s.skillMd === null ? null : crlf(s.skillMd) })),
      sourceFiles: tree.sourceFiles.map((f) => ({ ...f, text: crlf(f.text) })),
    };
    expect(render(reversed).files).toEqual(a.files);
    expect(render(windows).files).toEqual(a.files);
    expect(render(tree).files).toEqual(a.files);
  });

  it("are reported stale when a skill changes, and when a generated file is missing or edited", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "skills-stale-"));
    try {
      for (const p of ["skills", "src/lib/skills/main", "src/lib/skills/generated"]) cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
      expect(staleFiles(dir)).toEqual({ errors: [], stale: [] });

      const hero = path.join(dir, "skills/sections/hero/SKILL.md");
      writeFileSync(hero, readFileSync(hero, "utf8").replace("Name first, headline second", "Headline first, name second"));
      const afterEdit = staleFiles(dir);
      expect(afterEdit.errors).toEqual([]);
      expect(afterEdit.stale).toContain(GENERATED.serverRegistry);

      rmSync(path.join(dir, GENERATED.index));
      expect(staleFiles(dir).stale).toContain(GENERATED.index);

      const built = build(dir);
      expect(built.files).not.toBeNull();
      expect(staleFiles(dir)).toEqual({ errors: [], stale: [] });

      writeFileSync(path.join(dir, GENERATED.clientCatalog), `${read(GENERATED.clientCatalog)}// hand edit\n`);
      expect(staleFiles(dir).stale).toEqual([GENERATED.clientCatalog]);

      // An invalid skill stops the build and writes nothing.
      writeFileSync(path.join(dir, "skills/sections/hero/metadata.json"), "{ not json");
      expect(build(dir).files).toBeNull();
      expect(staleFiles(dir).errors.length).toBeGreaterThan(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
  it("contain no timestamps, no carriage returns and no machine paths", () => {
    for (const file of Object.values(GENERATED)) {
      const text = read(file);
      expect(text, file).not.toContain("\r");
      expect(text, file).not.toMatch(/\b20\d\d-\d\d-\d\d/);
      expect(text, file).not.toMatch(/[A-Za-z]:[\\/]/);
    }
  });

  it("keep the client catalog free of instruction text and the server registry server-only", () => {
    const client = read(GENERATED.clientCatalog);
    const server = read(GENERATED.serverRegistry);
    expect(client).not.toContain("server-only");
    expect(server).toMatch(/^(\/\/.*\n)+import "server-only";/);
    // No section of any SKILL.md appears in the client module.
    for (const s of readTree().skills) {
      const md = parseSkillMd(s.skillMd ?? "");
      if (!md.ok) continue;
      for (const sec of md.sections) expect(client.includes(JSON.stringify(sec.text).slice(1, 60)), `${s.dir} ${sec.heading}`).toBe(false);
    }
    expect(client).not.toContain("Purpose");
    // About 2.3 KB per section skill (its variant menu). A size guard, so a skill cannot quietly grow the client module. Drawing a page
    // does not load it: the renderer reads the much smaller variant index.
    expect(client.length).toBeLessThan(50_000);
    expect(read(GENERATED.variantIndex).length).toBeLessThan(6_000);
    expect(read(GENERATED.variantIndex)).not.toContain("whenToUse");
  });

  it("put the same skills in the catalog, the index and the registry", () => {
    const catalog = JSON.parse(read(GENERATED.catalogJson));
    const ids = catalog.skills.map((s: { id: string }) => s.id);
    expect(ids).toEqual(EXPECTED_IDS);
    const index = read(GENERATED.index);
    for (const id of ids) expect(index).toContain(id);
    const server = read(GENERATED.serverRegistry);
    for (const id of ids) expect(server).toContain(JSON.stringify(id));
  });
});

describe("where the engine is allowed to run", () => {
  const src = walk(path.join(ROOT, "src")).filter((f) => /\.(ts|tsx|mjs)$/.test(f));
  const engine = src.filter((f) => rel(f).startsWith("src/lib/skills/"));

  it("reads no files at run time, so a deployed server needs no access to the skills folder", () => {
    for (const f of engine) {
      if (f.endsWith("SKILL.md")) continue;
      const text = readFileSync(f, "utf8");
      expect(text, rel(f)).not.toMatch(/from ["']node:|require\(|readFileSync|readFile\(|createReadStream|\bfs\./);
    }
  });

  it("is imported by no client code except through the client-safe modules", () => {
    const serverOnly = /@\/lib\/skills\/(registry|loader|router|generated\/registry)|\.\/(registry|loader|router)["']|generated\/registry\.generated/;
    for (const f of src) {
      if (rel(f).startsWith("src/lib/skills/")) continue;
      const text = readFileSync(f, "utf8");
      // A module that is itself server-only (the AI routes' helpers) may use the server-only skill modules.
      if (text.includes('import "server-only";')) continue;
      expect(text, rel(f)).not.toMatch(serverOnly);
    }
  });

  it("marks every server module server-only, and no client-safe module imports one", () => {
    for (const name of ["registry", "loader", "router"]) expect(read(`src/lib/skills/${name}.ts`)).toMatch(/^import "server-only";/);
    for (const name of ["selector", "validator", "fallback", "token-budget", "design-contract", "types"]) {
      const text = read(`src/lib/skills/${name}.ts`);
      expect(text, name).not.toContain("server-only");
      expect(text, name).not.toMatch(/from ["']\.\/(registry|loader|router)["']|registry\.generated/);
    }
  });
});

describe("the manifest matches the app", () => {
  const manifest = JSON.parse(read("skills/manifest.json"));

  it("lists the real section types, themes and templates", () => {
    expect([...manifest.sections].sort()).toEqual(blockDefinitions.map((d) => d.type).sort());
    expect([...manifest.directions].sort()).toEqual(DIRECTIONS.map((d) => d.id).sort());
    expect([...manifest.professions].sort()).toEqual(PROFESSIONS.map((p) => p.id).sort());
    expect([...manifest.themes].sort()).toEqual([...themeIds].sort());
    expect([...manifest.accents].sort()).toEqual([...accentIds].sort());
    // Every template a profession claims is a real template, and every template except the blank one maps to a profession.
    const claimed = PROFESSIONS.flatMap((p) => p.config.presetIds);
    expect(claimed.sort()).toEqual(presets.map((p) => p.id).filter((id) => id !== "blank").sort());
  });

  it("names only renderers that exist, with settings the app's own schema accepts and refuses", () => {
    const renderers = read("src/components/portfolio/blocks.tsx");
    for (const [component, spec] of Object.entries(manifest.renderers) as [string, { storedIn: string; config: Record<string, string[]> }][]) {
      const def = getBlockDefinition(component);
      expect(def, component).toBeDefined();
      expect(renderers, component).toContain(`"${component}"`);
      if (spec.storedIn === "design.variant") {
        // The layout is kept in design.variant: the schema accepts each id and refuses a malformed one, and a renderer is registered for each.
        expect(Object.keys(spec.config), component).toEqual(["variant"]);
        for (const v of spec.config.variant) {
          expect(blockDesign.safeParse({ variant: v }).success, v).toBe(true);
          expect(VARIANT_COMPONENTS[component]?.[v], v).toBeTypeOf("function");
        }
        expect(Object.keys(VARIANT_COMPONENTS[component] ?? {}).sort(), component).toEqual([...spec.config.variant].sort());
        expect(blockDesign.safeParse({ variant: "__NOT A VALUE__" }).success).toBe(false);
        continue;
      }
      expect(spec.storedIn, component).toBe("data");
      for (const [key, values] of Object.entries(spec.config)) {
        for (const v of values) expect(def!.schema.safeParse({ [key]: v }).success, `${component}.${key}=${v}`).toBe(true);
        expect(def!.schema.safeParse({ [key]: "__not_a_value__" }).success, `${component}.${key} must refuse other values`).toBe(false);
        // The manifest lists every choice the editor offers, no more and no less.
        const field = def!.fields.find((f) => f.name === key);
        if (field && field.kind === "select") expect([...values].sort()).toEqual(field.options.map((o) => o.value).sort());
      }
    }
  });

  it("uses the same override vocabulary as the section design schema", () => {
    expect([...OVERRIDE_KEYS].sort()).toEqual(Object.keys(OVERRIDE_SPEC).sort());
    for (const key of OVERRIDE_KEYS) {
      const spec = OVERRIDE_SPEC[key];
      for (const value of Object.values(spec.values)) expect(blockDesign.safeParse({ [spec.design]: value }).success, `${key}=${value}`).toBe(true);
      expect(blockDesign.safeParse({ [spec.design]: "__nope__" }).success).toBe(false);
    }
  });

  it("keeps the spacing scale equal to the stylesheet", () => {
    const css = read("src/app/globals.css");
    const scale = (name: string) => Number(css.match(new RegExp(`\\[data-space="${name}"\\]\\s*\\{\\s*--pf-s:\\s*([0-9.]+)`))?.[1]);
    expect(scale("compact")).toBe(SPACING_SCALE.compact);
    expect(scale("roomy")).toBe(SPACING_SCALE.roomy);
  });
});
