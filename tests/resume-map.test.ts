import { describe, expect, it } from "vitest";
import { applyDocOp, contextFor } from "@/lib/ai/ops";
import { needsConfirmation } from "@/lib/ai/protocol";
import { docFromPreset } from "@/lib/presets";
import { factsToOps, resumeFacts } from "@/lib/server/ai/resume";

const facts = resumeFacts.parse({
  name: "Kavya Reddy",
  headline: "Mechanical Design Engineer",
  email: "kavya@example.com",
  location: "Hyderabad, India",
  summary: "Designs fixtures. Call +91 98765 43210 anytime. Active 2020 – 2024.",
  experience: [{ role: "Design Engineer", org: "Torque Forge", start: "2023", end: "Present", summary: "Fixtures" }, { role: "", org: "", start: "", end: "", summary: "" }],
  education: [{ degree: "B.E. Mechanical", institution: "Deccan College", start: "2018", end: "2022" }],
  skills: [{ group: "CAD", items: ["SolidWorks", "ANSYS"] }],
  projects: [{ title: "Welding fixture", summary: "Quick-change pins", url: "github.com/kavya/fixture" }],
  certifications: [{ title: "CSWA", issuer: "Dassault", date: "2022" }],
  publications: [{ title: "Paper", doi: "bad doi" }],
});

function run(doc = docFromPreset("blank", false)) {
  const ops = factsToOps(doc, facts);
  const ctx = contextFor(doc, []);
  let d = doc;
  const results = ops.map((op) => {
    if (needsConfirmation(op)) return { op, ok: "deferred" as const };
    const r = applyDocOp(d, op, ctx);
    if (r.outcome.ok) d = r.doc;
    return { op, ok: r.outcome.ok, message: r.outcome.message };
  });
  return { ops, results, doc: d };
}

describe("résumé facts → portfolio", () => {
  it("fills the profile and facets, and every operation validates", () => {
    const { results, doc } = run();
    expect(results.filter((r) => r.ok === false)).toEqual([]);
    expect(doc.profile.name).toBe("Kavya Reddy");
    expect(doc.blocks.map((b) => b.type)).toEqual(expect.arrayContaining(["experience", "education", "skills", "projects", "achievements", "publications"]));
  });

  it("drops empty entries, keeps dates, removes phone numbers from copied text", () => {
    const { doc } = run();
    const exp = doc.blocks.find((b) => b.type === "experience")!.data as { items: unknown[] };
    expect(exp.items).toHaveLength(1);
    expect(doc.profile.bio).not.toMatch(/98765/);
    expect(doc.profile.bio).toContain("2020 – 2024");
  });

  it("puts email and location in a separate operation that needs confirmation", () => {
    const { ops, doc } = run();
    const contact = ops.find((o) => o.profile && "email" in o.profile)!;
    expect(needsConfirmation(contact)).not.toBeNull();
    expect(doc.profile.email).toBe("");
  });

  it("fills an existing empty facet instead of adding a duplicate", () => {
    const base = docFromPreset("developer", false);
    const { doc } = run(base);
    expect(doc.blocks.filter((b) => b.type === "experience")).toHaveLength(1);
    expect(doc.blocks.filter((b) => b.type === "skills")).toHaveLength(1);
  });

  it("fixes bare domains and rejects malformed DOIs", () => {
    const { doc } = run();
    const p = doc.blocks.find((b) => b.type === "projects")!.data as { items: { url: string }[] };
    expect(p.items[0].url).toBe("https://github.com/kavya/fixture");
    const pubs = doc.blocks.find((b) => b.type === "publications")!.data as { items: { doi: string }[] };
    expect(pubs.items[0].doi).toBe("");
  });
});

describe("designed layout", () => {
  const trade = resumeFacts.parse({
    name: "Test Person", headline: "Plant In-charge",
    summary: "Injection moulding professional with 20 years of experience. Ran machines from 50T to 450T. Supervised teams of 40 people across automotive and packaging work. Experienced in mould setting, changeovers and defect troubleshooting on many machine brands. Brings a practical approach to production planning, shift coordination and manpower allocation.",
    experience: [{ role: "Plant In-charge", org: "Acme Plast", start: "2015", end: "Present" }],
    education: [{ degree: "Class XII", institution: "State Board" }],
    skills: [{ group: "Materials", items: ["ABS, PP, HDPE", "PC and other plastics"] }, { group: "Machine brands", items: ["Milacron", "Toshiba"] }],
    equipment: [{ name: "Milacron" }, { name: "Toshiba" }], equipmentSummary: "Machine capacity 50T to 450T",
    keyFacts: [{ label: "Years of experience", value: "20" }],
  });
  const design = { theme: { id: "technical" as const, mode: "light" as const, accent: "orange" as const }, sections: [{ type: "chart", title: "At a glance" }, { type: "equipment", title: "Machines I've run" }, { type: "experience", title: "Career path" }, { type: "hologram", title: "x" }], asks: [] };

  it("orders and titles sections by the design, ignores unknown types, keeps contact last", () => {
    const doc = docFromPreset("blank", false);
    let d = doc; const ctx = contextFor(doc, []);
    for (const op of factsToOps(doc, trade, design)) { if (!needsConfirmation(op)) { const r = applyDocOp(d, op, ctx); expect(r.outcome.ok, r.outcome.message).toBe(true); d = r.doc; } }
    const visible = d.blocks.filter((b) => b.visible);
    expect(visible.map((b) => b.title || b.type)).toEqual(["hero", "At a glance", "Machines I've run", "Career path", "About", "Skills", "Education", "Contact"]);
    expect(d.theme.id).toBe("technical");
  });

  it("splits comma lists into separate skills and keeps the short bio separate from About", () => {
    const doc = docFromPreset("blank", false);
    let d = doc; const ctx = contextFor(doc, []);
    for (const op of factsToOps(doc, trade, null)) if (!needsConfirmation(op)) d = applyDocOp(d, op, ctx).doc;
    const skills = d.blocks.find((b) => b.type === "skills")!.data as { groups: { items: string[] }[] };
    expect(skills.groups[0].items).toEqual(["ABS", "PP", "HDPE", "PC and other plastics"]);
    const about = d.blocks.find((b) => b.type === "about" && b.visible)!.data as { body: string };
    expect(d.profile.bio.length).toBeLessThan(about.body.length);
    expect(skills.groups.flatMap((g) => g.items)).not.toContain("Milacron");
  });
});
