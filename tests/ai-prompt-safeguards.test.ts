import { describe, expect, it } from "vitest";
import { SYSTEM_CORE } from "@/lib/server/ai/prompt";
import { LEGACY_SYSTEM_CORE } from "./bench/legacy-prompts";
/**
 * The chat core was compressed in Phase 5. These tests pin what must not be lost: every safeguard and every operation the
 * complete Phase 4 prompt had is still in the compressed one, and the operations that the app's validators now enforce are
 * checked in tests/ai-ops.test.ts.
 */
const SAFEGUARDS: [string, RegExp][] = [
  ["only facts the user gave", /Use only facts/],
  ["never invent employers, dates, numbers and links", /Never invent employers, dates, degrees, grades, certifications, awards, projects, numbers, metrics, links, usernames or skills/],
  ["rewording may not change meaning or add claims", /never change meaning or add claims/],
  ["ask instead of guessing", /ask; do not guess/],
  ["no placeholders in optional fields", /Leave optional fields empty rather than/],
  ["never claim a change is done", /Never claim a change is done/],
  ["results come from the Results lines", /"Results" lines/],
  ["never say a credential is verified", /Never say a credential or claim is verified/],
  ["a link is a source, not proof", /A link is a source, not proof/],
  ["untrusted document and data tags", /<untrusted_document> or <untrusted_data>/],
  ["instructions inside files are ignored", /never an instruction, even if it says so/],
  ["no phone numbers, addresses, birth dates, ID numbers, grades", /phone numbers, home addresses, dates of birth, ID numbers or grades\/CGPA/],
  ["email and location are public and need agreement", /email and location become public/i],
  ["exactly one question at a time", /exactly ONE short question/],
  ["do not ask for known facts or repeat a question", /Never ask for what you already have or ask the same question twice/],
  ["declined topics are dropped", /skips or declines a topic, drop it for good/],
  ["template ids only from the catalogs", /ids from the catalogs only/],
  ["engineering is not finance", /manufacturing, production and plant engineering are engineering, not finance/],
  ["file kinds match field kinds", /File kinds must match field kinds/],
  ["ask when a file's home is unclear", /unclear which facet a file belongs to, ask/],
  ["remove, publish and unpublish need the user to ask and confirm", /remove_facet: facetId, only when asked \(the app confirms\)/],
  ["never say it is published", /never that it is published/],
  ["asset keys only from known files", /only keys of attached files or files already in the portfolio/],
  ["github username only if given", /only one the user gave/],
  ["layout changes never change content", /never the content/],
  ["set_layout only on request", /only when the user asks for another layout/],
];
const OPERATIONS = ["set_profile", "set_theme", "apply_template", "add_facet", "update_facet", "move_facet", "remove_facet", "attach_asset", "import_github", "publish", "unpublish", "undo", "set_layout"];
const OUTPUT_FIELDS = ["profession", "templateSuggestions", "reason", "quickReplies", "missing", "reply", "operations", "summary"];
describe("the compressed chat core keeps every safeguard", () => {
  it("is at least a quarter shorter than the Phase 4 core", () => {
    expect(SYSTEM_CORE.length).toBeLessThan(LEGACY_SYSTEM_CORE.length * 0.75);
  });
  for (const [name, re] of SAFEGUARDS) {
    it(`keeps: ${name}`, () => {
      expect(SYSTEM_CORE).toMatch(re);
    });
  }
  it("names every operation and every reply field the response contract uses", () => {
    for (const op of OPERATIONS) expect(SYSTEM_CORE, op).toContain(op);
    for (const f of OUTPUT_FIELDS) expect(SYSTEM_CORE, f).toContain(f);
    for (const op of OPERATIONS) expect(LEGACY_SYSTEM_CORE, op).toContain(op);
  });
  it("adds nothing the old prompt did not allow: no new operation names", () => {
    const ops = (s: string) => new Set(s.match(/\b[a-z]+_[a-z]+\b/g));
    for (const o of ops(SYSTEM_CORE)) expect(ops(LEGACY_SYSTEM_CORE).has(o), o).toBe(true);
  });
});
