import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import {
  applyPatches, buildGround, capability, checkEntries, checkRewrite, checkSkills, collectSlots, docText,
  extractEntries, inDetails, planRegen, type Slot,
} from "@/lib/ai/regenerate";
import { skillFor } from "@/lib/ai/section-skills";

function makeDoc(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", headline: "", bio: "" },
    blocks: [
      createBlock("hero", ""),
      createBlock("about", "About", { body: "" }),
      createBlock("skills", "Skills", { groups: [] }),
      createBlock("projects", "Projects", { items: [] }),
      createBlock("experience", "Experience", { items: [{ role: "Backend intern", org: "Example Fintech", start: "2025", end: "2025", summary: "Built dashboards." }] }),
      createBlock("achievements", "Awards", { items: [] }),
      createBlock("repos", "Repos", { items: [{ name: "queue-lite", description: "A tiny job queue for Go.", language: "Go", stars: 3, url: "" }] }),
      createBlock("testimonials", "Words", { items: [] }),
    ],
  };
}
const block = (doc: PortfolioDoc, type: string) => doc.blocks.find((b) => b.type === type)!;
const groundOf = (doc: PortfolioDoc, details: string) => buildGround(`${docText(doc)}\n${details}`);

describe("what the panel offers", () => {
  const doc = makeDoc();
  it("an empty text section needs details and says what it will do with them", () => {
    const c = capability(doc, block(doc, "about"));
    expect(c).toMatchObject({ usable: true, canReword: false, create: "text", needsDetails: true, doesWithout: null });
    expect(c.doesWith).toMatch(/using your details/);
    expect(c.detailsHint.length).toBeGreaterThan(15);
  });
  it("a section with text offers both, and does not need details", () => {
    const d = makeDoc();
    block(d, "about").data = { body: "I build small tools for my college." };
    expect(capability(d, block(d, "about"))).toMatchObject({ usable: true, canReword: true, needsDetails: false });
  });
  it("a list section adds entries and keeps the existing ones", () => {
    const c = capability(doc, block(doc, "experience"));
    expect(c).toMatchObject({ usable: true, canReword: true, create: "list" });
    expect(c.doesWith).toMatch(/existing entries stay/);
  });
  it("credentials can be created from details but have nothing to reword", () => {
    expect(capability(doc, block(doc, "achievements"))).toMatchObject({ usable: true, canReword: false, create: "list", needsDetails: true });
  });
  it("an empty skills section can be filled from details", () => {
    expect(capability(doc, block(doc, "skills"))).toMatchObject({ usable: true, canReword: false, create: "skills", needsDetails: true });
  });
  it("repositories can be reworded but take no details", () => {
    expect(capability(doc, block(doc, "repos"))).toMatchObject({ usable: true, canReword: true, create: "none", doesWith: null });
  });
  it("testimonials, charts, galleries and links are not usable and say why", () => {
    for (const type of ["testimonials"]) {
      const c = capability(doc, block(doc, type));
      expect(c.usable).toBe(false);
      expect(c.reason).toMatch(/other people's words/);
    }
    for (const type of ["chart", "gallery", "links"]) {
      const d = { ...doc, blocks: [createBlock(type, "x")] };
      const c = capability(d, d.blocks[0]);
      expect(c.usable, type).toBe(false);
      expect(c.reason?.length, type).toBeGreaterThan(20);
    }
  });
});

describe("which flow a request takes", () => {
  const doc = makeDoc();
  it("no details: rewords text, regroups skills", () => {
    expect(planRegen(doc, block(doc, "experience"), false)).toEqual({ ok: true, mode: "reword" });
    const d = makeDoc();
    block(d, "skills").data = { groups: [{ name: "A", items: ["Go", "SQL", "React"] }] };
    expect(planRegen(d, block(d, "skills"), false)).toEqual({ ok: true, mode: "skills" });
  });
  it("details: rewrites text sections, adds list entries, regroups skills", () => {
    expect(planRegen(doc, block(doc, "about"), true)).toEqual({ ok: true, mode: "rewrite" });
    expect(planRegen(doc, block(doc, "hero"), true)).toEqual({ ok: true, mode: "rewrite" });
    expect(planRegen(doc, block(doc, "projects"), true)).toEqual({ ok: true, mode: "add" });
    expect(planRegen(doc, block(doc, "skills"), true)).toEqual({ ok: true, mode: "skills" });
  });
  it("an empty section without details is refused with a pointer to the details box", () => {
    const r = planRegen(doc, block(doc, "about"), false);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/details/);
  });
  it("details are refused where nothing can be created, and for sections that are never written", () => {
    const a = planRegen(doc, block(doc, "repos"), true);
    expect(a.ok).toBe(false);
    expect(!a.ok && a.error).toMatch(/imported/);
    const b = planRegen(doc, block(doc, "testimonials"), true);
    expect(b.ok).toBe(false);
  });
});

describe("empty text becomes a slot when details are given", () => {
  const doc = makeDoc();
  it("hero offers an empty headline and an empty bio only when asked", () => {
    expect(collectSlots(doc, block(doc, "hero"))).toHaveLength(0);
    const slots = collectSlots(doc, block(doc, "hero"), true);
    expect(slots.map((s) => [s.keys.join("."), s.text])).toEqual([["headline", ""], ["bio", ""]]);
  });
  it("a text section offers its field, and a list section offers nothing this way", () => {
    expect(collectSlots(doc, block(doc, "about"), true).map((s) => s.keys.join("."))).toEqual(["data.body"]);
    expect(collectSlots(doc, block(doc, "experience"), true)).toHaveLength(0);
  });
  it("filling an empty field patches from an empty string", () => {
    const slot = collectSlots(doc, block(doc, "about"), true)[0];
    const r = applyPatches(doc, [{ target: slot.target, keys: slot.keys, before: "", after: "I build small tools for my college." }]);
    expect(r.applied).toBe(1);
    expect((block(r.doc, "about").data as { body: string }).body).toBe("I build small tools for my college.");
  });
});

describe("text written from the person's own details", () => {
  const details = "I am a final-year CS student at Example University in Pune. I led a team of 4 on the lab booking app and I use Go and Next.js.";
  const doc = makeDoc();
  const g = groundOf(doc, details);
  const empty: Slot = { id: 1, target: { kind: "profile" }, keys: ["bio"], label: "Short bio", text: "", max: 4000, multiline: true };

  it("accepts a first version that uses only the details, including their numbers and names", () => {
    const r = checkRewrite(empty, "I am a final-year CS student at Example University in Pune. I led a team of 4 on the lab booking app, working in Go and Next.js.", g);
    expect(r).toMatchObject({ ok: true, changed: true });
  });
  it("refuses a number, a name or a tool that is in neither the details nor the portfolio", () => {
    expect(checkRewrite(empty, "I am a final-year CS student in Pune. I led a team of 9 on the lab booking app, working in Go and Next.js.", g).ok).toBe(false);
    expect(checkRewrite(empty, "I am a final-year CS student at Stanford in Pune. I led a team on the lab booking app, working in Go and Next.js.", g).ok).toBe(false);
    expect(checkRewrite(empty, "I am a final-year CS student in Pune. I led the lab booking app, working in Go and Kubernetes.", g).ok).toBe(false);
  });
  it("refuses praise even with details, unless the person wrote it", () => {
    expect(checkRewrite(empty, "A passionate final-year CS student in Pune who led the lab booking app.", g).ok).toBe(false);
    const own = groundOf(doc, `${details} I am passionate about tools.`);
    expect(checkRewrite(empty, "A passionate final-year CS student in Pune who led the lab booking app.", own).ok).toBe(true);
  });
  it("refuses text that does not come from the details", () => {
    const r = checkRewrite(empty, "Results-oriented professional delivering scalable enterprise solutions through disciplined collaboration and relentless iteration every quarter.", g);
    expect(r.ok).toBe(false);
  });
  it("an empty field has no length ratio to keep, only the limit", () => {
    expect(checkRewrite(empty, "CS student in Pune.", g).ok).toBe(true);
    expect(checkRewrite({ ...empty, max: 20 }, "I am a final-year CS student at Example University in Pune.", g).ok).toBe(false);
  });
});

describe("length options", () => {
  const original = "I build web apps from the database schema to the deploy pipeline, and I like small, fast tools that students use.";
  const slot: Slot = { id: 1, target: { kind: "profile" }, keys: ["bio"], label: "Short bio", text: original, max: 4000, multiline: true };
  const g = buildGround(original);
  const short = "I build web apps from schema to deploy pipeline, and like small, fast tools.";
  const long = `${original} I build web apps from the database schema to the deploy pipeline, and I like small, fast tools that students use every day.`;
  it("a shorter answer is accepted when shorter is asked, and a much longer one is not", () => {
    expect(checkRewrite(slot, short, g, { length: "shorter" }).ok).toBe(true);
    expect(checkRewrite(slot, long, g, { length: "shorter" }).ok).toBe(false);
  });
  it("a longer answer passes only when longer is asked", () => {
    expect(checkRewrite(slot, long, g, { length: "same" }).ok).toBe(false);
    expect(checkRewrite(slot, long, g, { length: "longer" }).ok).toBe(true);
  });
});

describe("skills named in the details", () => {
  const original = [{ name: "Languages", items: ["Go", "SQL"] }, { name: "Web", items: ["React", "Next.js"] }];
  it("finds a term only as a whole word, in the person's spelling", () => {
    expect(inDetails("I also use Rust, docker and Figma.", "rust")).toBe("Rust");
    expect(inDetails("I also use Rust, docker and Figma.", "Docker")).toBe("docker");
    expect(inDetails("I use Google Cloud.", "Go")).toBeNull();
    expect(inDetails("I use C++ daily.", "C")).toBeNull();
    expect(inDetails("I use C++ daily.", "C++")).toBe("C++");
    expect(inDetails("I use Node.js.", "Node.js")).toBe("Node.js");
    expect(inDetails("", "Go")).toBeNull();
  });
  it("accepts a regrouping that adds the skills the person named, and reports them", () => {
    const r = checkSkills(original, [
      { name: "Languages", items: ["Go", "SQL", "rust"] },
      { name: "Web", items: ["React", "Next.js"] },
      { name: "Tools", items: ["DOCKER", "Figma"] },
    ], "I also use Rust, Docker and Figma.");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.added).toEqual(["Rust", "Docker", "Figma"]);
      expect(r.groups.flatMap((g) => g.items)).toEqual(["Go", "SQL", "Rust", "React", "Next.js", "Docker", "Figma"]);
    }
  });
  it("still refuses a skill that is in neither the skills nor the details, and a dropped one", () => {
    const r = checkSkills(original, [{ name: "Languages", items: ["Go", "SQL", "Haskell"] }, { name: "Web", items: ["React", "Next.js"] }], "I also use Rust.");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/added the skill "Haskell"/);
    const dropped = checkSkills(original, [{ name: "A", items: ["Go", "SQL"] }, { name: "B", items: ["React", "Rust"] }], "I also use Rust.");
    expect(dropped.ok).toBe(false);
    expect(!dropped.ok && dropped.problems.join(" ")).toMatch(/dropped/);
  });
  it("an empty section can be built from the details alone", () => {
    const r = checkSkills([], [{ name: "Languages", items: ["Rust", "Go"] }, { name: "Tools", items: ["Docker", "Figma"] }], "Rust, Go, Docker and Figma.");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.added).toHaveLength(4);
  });
  it("small sets may keep one skill alone", () => {
    const r = checkSkills([], [{ name: "Code", items: ["Rust", "Go"] }, { name: "Design", items: ["Figma"] }], "Rust, Go and Figma.");
    expect(r.ok).toBe(true);
  });
});

describe("new entries written from details", () => {
  const projects = skillFor("projects")!.entry!;
  const experience = skillFor("experience")!.entry!;
  const achievements = skillFor("achievements")!.entry!;
  const doc = makeDoc();
  const details = "Project: Lab equipment booking. A booking calendar with email reminders for the physics lab. I was backend lead in a team of 3, using Go and Next.js. It replaced a paper register.";
  const g = groundOf(doc, details);
  const good = { title: "Lab equipment booking", summary: "A booking calendar with email reminders that replaced the paper register for the physics lab.", role: "Backend lead", methods: ["Go", "Next.js"], outcome: "" };

  it("accepts an entry whose facts all come from the details", () => {
    const r = checkEntries(projects, [], [good], g, 6);
    expect(r.rejected).toEqual([]);
    expect(r.accepted).toEqual([good]);
  });
  it("refuses a made-up tool, number, organisation or result, and says which field", () => {
    const tool = checkEntries(projects, [], [{ ...good, methods: ["Go", "Kubernetes"] }], g, 6);
    expect(tool.accepted).toEqual([]);
    expect(tool.rejected[0].problems.join(" ")).toMatch(/methods: "Kubernetes"/);
    const num = checkEntries(projects, [], [{ ...good, outcome: "Cut booking time by 40%" }], g, 6);
    expect(num.rejected[0].problems.join(" ")).toMatch(/outcome: it adds the number "40"/);
    const org = checkEntries(experience, [], [{ role: "Backend intern", org: "Google", start: "2025", end: "2025", summary: "" }], g, 6);
    expect(org.rejected[0].problems.join(" ")).toMatch(/org: it adds "Google"/);
    const praise = checkEntries(projects, [], [{ ...good, summary: "An innovative booking calendar with email reminders for the physics lab." }], g, 6);
    expect(praise.rejected[0].problems.join(" ")).toMatch(/innovative/);
  });
  it("refuses a result the model invents even when it sounds plain", () => {
    const r = checkEntries(projects, [], [{ ...good, outcome: "Used by every department in the college" }], g, 6);
    expect(r.accepted).toEqual([]);
  });
  it("needs an identifying field, ignores fields it does not know, and never takes links or files", () => {
    expect(checkEntries(projects, [], [{ summary: "A booking calendar with email reminders." }], g, 6).rejected[0].problems.join(" ")).toMatch(/it has no title/);
    const r = checkEntries(projects, [], [{ ...good, url: "https://evil.example", image: { key: "u/x/y.png" }, repoUrl: "https://x.example" }], g, 6);
    expect(r.accepted).toHaveLength(1);
    expect(Object.keys(r.accepted[0]).sort()).toEqual(["methods", "outcome", "role", "summary", "title"]);
  });
  it("drops an entry the section already has, and a repeat within the answer", () => {
    const existing = [{ title: "lab equipment booking", summary: "x" }];
    const r = checkEntries(projects, existing, [good, { ...good, title: "Mess app" }, { ...good, title: "Mess app" }], groundOf(doc, `${details} Mess app is another project, and a Mess app.`), 6);
    expect(r.duplicates).toEqual(["Lab equipment booking", "Mess app"]);
    expect(r.accepted).toHaveLength(1);
  });
  it("accepts at most the number it is given", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ ...good, title: `Lab equipment booking ${i}` }));
    const r = checkEntries(projects, [], many, groundOf(doc, `${details} 0 1 2 3 4`), 2);
    expect(r.accepted).toHaveLength(2);
  });
  it("keeps dates and job titles from the details and fixes a bad type to the fallback", () => {
    const d = "Backend intern at Example Fintech from 2025 to 2026. I built the audit-log service.";
    const e = checkEntries(experience, [], [{ role: "Backend intern", org: "Example Fintech", start: "2025", end: "2026", summary: "Built the audit-log service." }], groundOf(doc, d), 6);
    expect(e.accepted).toHaveLength(1);
    const a = checkEntries(achievements, [], [{ title: "Smart India Hackathon", kind: "trophy", issuer: "Example Council", date: "2025" }], groundOf(doc, "Smart India Hackathon, Example Council, 2025"), 6);
    expect(a.accepted[0].kind).toBe("achievement");
    const wrongDate = checkEntries(achievements, [], [{ title: "Smart India Hackathon", kind: "award", issuer: "Example Council", date: "2024" }], groundOf(doc, "Smart India Hackathon, Example Council, 2025"), 6);
    expect(wrongDate.accepted).toEqual([]);
  });
  it("refuses an answer that is not a list", () => {
    const r = checkEntries(projects, [], { title: "x" }, g, 6);
    expect(r.rejected[0].problems[0]).toMatch(/list of entries/);
  });
  it("reads entries however they are wrapped", () => {
    expect(extractEntries('{"entries":[{"title":"a"}]}')).toEqual([{ title: "a" }]);
    expect(extractEntries([{ title: "a" }])).toEqual([{ title: "a" }]);
    expect(extractEntries('Here:\n```json\n{"entries":[{"title":"a"}]]}\n```')).toEqual([{ title: "a" }]);
    expect(extractEntries({ result: { items: [{ title: "a" }] } })).toEqual([{ title: "a" }]);
    expect(extractEntries("nothing")).toBeNull();
  });
});
