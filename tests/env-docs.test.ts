import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../scripts/lib/skills-build.mjs";
/** The environment variables the code reads are the ones the README and .env.example describe, and the example holds no secret. */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs)$/.test(name)) out.push(p);
  }
  return out;
}
const used = [...new Set(["src", "scripts"].flatMap((d) => walk(path.join(ROOT, d))).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)].map((m) => m[1])))].filter((n) => n !== "NODE_ENV").sort();
const readme = readFileSync(path.join(ROOT, "README.md"), "utf8");
const example = readFileSync(path.join(ROOT, ".env.example"), "utf8");
describe("environment documentation", () => {
  it("finds the variables the code reads", () => {
    expect(used).toEqual(expect.arrayContaining(["AWS_REGION", "BUCKET_NAME", "AI_SKILLS", "AI_REGENERATE_MODEL_ID", "APP_URL"]));
  });
  for (const name of used) {
    it(`documents ${name} in the README and .env.example`, () => {
      expect(readme, "README.md").toContain(`\`${name}\``);
      expect(example, ".env.example").toContain(name);
    });
  }
  it("documents AWS_PROFILE, which the AWS SDK reads", () => {
    expect(readme).toContain("`AWS_PROFILE`");
    expect(example).toContain("AWS_PROFILE=");
  });
  it("keeps secrets out of the example and the example out of the ignore list", () => {
    expect(example).not.toMatch(/AKIA[0-9A-Z]{16}|secret|BEGIN [A-Z ]*PRIVATE KEY|aws_access_key_id/i);
    expect(readFileSync(path.join(ROOT, ".gitignore"), "utf8")).toContain("!.env.example");
  });
});
