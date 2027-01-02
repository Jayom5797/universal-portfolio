import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../scripts/lib/skills-build.mjs";
/**
 * What each page is allowed to pull into the browser. The published page and the public examples draw a portfolio, so they may
 * read the tiny layout index and the direction tokens, and nothing that only the editor or the server needs: no catalog, no
 * direction or profession configuration, no director, no quality checks and no instruction text.
 */
const SRC = path.join(ROOT, "src");
function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) if (existsSync(c) && /\.(ts|tsx|mjs)$/.test(c)) return c;
  return null;
}
function graph(entry: string): Set<string> {
  const seen = new Set<string>();
  const visit = (f: string) => {
    if (seen.has(f)) return;
    seen.add(f);
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|^import\s+["']([^"']+)["']/gm)) {
      // A type-only import leaves no code behind.
      if (/^\s*(?:import|export)\s+type\b/.test(m[0])) continue;
      const next = resolveImport(f, m[1] ?? m[2] ?? m[3]);
      if (next) visit(next);
    }
  };
  visit(entry);
  return new Set([...seen].map((f) => path.relative(ROOT, f).split(path.sep).join("/")));
}
const EDITOR_ONLY = [
  /generated\/catalog\.generated/, /generated\/config\.generated/, /generated\/registry\.generated/,
  /skills\/(director|selector|config|design-apply|validator|layout-fit|loader|registry|router|fallback)\.ts/, /lib\/quality\//,
  /components\/editor\//, /components\/ai\//, /lib\/server\//, /lib\/ai\/(catalog|chat-context|protocol|ops|regenerate|section-skills|layout-intent|design-plan|grounding)/, /skills\/main\//,
];
describe("the published page stays light", () => {
  for (const entry of ["src/app/p/[slug]/page.tsx", "src/components/portfolio/portfolio-renderer.tsx", "src/app/examples/[preset]/page.tsx"]) {
    it(`${entry} does not reach editor-only or server-only modules`, () => {
      const files = graph(path.join(ROOT, entry));
      // The page itself is a server component and may read the database; what matters is what the renderer below it imports.
      const client = entry.endsWith("portfolio-renderer.tsx") ? [...files] : [...graph(path.join(ROOT, "src/components/portfolio/portfolio-renderer.tsx"))];
      for (const f of client) for (const re of EDITOR_ONLY) expect(re.test(f), `${f} matches ${re}`).toBe(false);
    });
  }
  it("the renderer reads only the small layout index and the direction tokens from the generated files", () => {
    const files = [...graph(path.join(ROOT, "src/components/portfolio/portfolio-renderer.tsx"))].filter((f) => f.includes("skills/generated/"));
    expect(files.sort()).toEqual(["src/lib/skills/generated/tokens.generated.ts", "src/lib/skills/generated/variants.generated.ts"]);
  });
  it("keeps the client catalog to section skills, so no direction, profession or quality metadata ships in it", () => {
    const text = readFileSync(path.join(ROOT, "src/lib/skills/generated/catalog.generated.ts"), "utf8");
    expect(text).not.toMatch(/"category": "(design-direction|profession|foundation|motion|quality)"/);
    expect(text.match(/"category": "section"/g)).toHaveLength(20);
    expect(text).not.toContain("server-only");
  });
  it("ships each direction's tokens once: the editor's configuration does not repeat them", () => {
    const config = readFileSync(path.join(ROOT, "src/lib/skills/generated/config.generated.ts"), "utf8");
    expect(config).not.toContain("--pf-radius");
    expect(config).not.toContain('"headingFont"');
  });
});
