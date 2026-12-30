import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/doc";
import { docFromPreset } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import {
  applyPatches, buildGround, checkRewrite, checkSkills, cleanText, collectSlots, describeRegen, docText,
  extractGroups, extractTexts, parseLooseJson, skillGroups, type Slot,
} from "@/lib/ai/regenerate";

const BIO = "Final-year CS student who likes building small, fast tools. I ship web apps end to end, from the database schema to the deploy pipeline.";
const HEADLINE = "Full-stack developer · TypeScript, Go and AWS";
const SUMMARY = "A mobile-first web app students use to rate meals; the mess committee sees weekly trends.";

function makeDoc(): PortfolioDoc {
  const base = docFromPreset("blank", false);
  return {
    ...base,
    profile: { ...base.profile, name: "Aarav Mehta", headline: HEADLINE, bio: BIO, location: "Pune, India", email: "aarav@example.com" },
    blocks: [
      createBlock("hero", ""),
      createBlock("skills", "Skills", { groups: [{ name: "Languages", items: ["TypeScript", "Go", "Python", "SQL"] }, { name: "Frameworks", items: ["Next.js", "React", "Node.js"] }] }),
      createBlock("projects", "Projects", { items: [
        { title: "Hostel mess feedback app", summary: SUMMARY, role: "Solo developer", methods: ["Next.js", "PostgreSQL"], outcome: "Used by 300 students" },
        { title: "Lab equipment booking", summary: "Replaced a paper register with a booking calendar.", role: "Backend lead", methods: ["Go"], outcome: "" },
      ] }),
      createBlock("about", "About", { body: "" }),
      createBlock("testimonials", "What people say", { items: [{ quote: "Great to work with.", author: "Sam Rao", role: "Lead" }] }),
      createBlock("gallery", "Renders", {}),
    ],
  };
}

const slotOf = (text: string, over: Partial<Slot> = {}): Slot => ({ id: 1, target: { kind: "profile" }, keys: ["bio"], label: "Short bio", text, max: 4000, multiline: true, ...over });
const ground = () => buildGround(docText(makeDoc()));
const block = (doc: PortfolioDoc, type: string) => doc.blocks.find((b) => b.type === type)!;

describe("which sections can be regenerated", () => {
  const doc = makeDoc();
  it("hero rewrites the headline and the bio, not the name or the links", () => {
    const slots = collectSlots(doc, block(doc, "hero"));
    expect(slots.map((s) => s.keys.join("."))).toEqual(["headline", "bio"]);
    expect(slots.every((s) => s.target.kind === "profile")).toBe(true);
  });
  it("projects offer each summary and each non-empty outcome, labelled with the project", () => {
    const slots = collectSlots(doc, block(doc, "projects"));
    expect(slots.map((s) => s.keys.join("."))).toEqual(["data.items.0.summary", "data.items.0.outcome", "data.items.1.summary"]);
    expect(slots[0].label).toContain("Hostel mess feedback app");
    expect(slots.map((s) => s.id)).toEqual([1, 2, 3]);
  });
  it("a section with no text points the person to the details box", () => {
    const r = describeRegen(doc, block(doc, "about"));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/Describe it in your details/);
  });
  it("testimonials and other fact sections are never rewritten, and say why", () => {
    for (const type of ["testimonials", "gallery"]) {
      const r = describeRegen(doc, block(doc, type));
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason.length).toBeGreaterThan(20);
    }
    expect(describeRegen(doc, block(doc, "testimonials"))).toMatchObject({ ok: false, reason: expect.stringMatching(/other people's words/) });
  });
  it("skills need at least three skills to regroup", () => {
    expect(describeRegen(doc, block(doc, "skills"))).toMatchObject({ ok: true, kind: "skills", count: 7 });
    const few = { ...block(doc, "skills"), data: { groups: [{ name: "A", items: ["x", "y"] }] } };
    expect(describeRegen(doc, few).ok).toBe(false);
  });
  it("hero, projects and text sections report how many pieces of text they hold", () => {
    expect(describeRegen(doc, block(doc, "hero"))).toMatchObject({ ok: true, kind: "text", count: 2 });
    expect(describeRegen(doc, block(doc, "projects"))).toMatchObject({ ok: true, kind: "text", count: 3 });
  });
});

describe("accepting or refusing a rewrite", () => {
  const g = ground();
  it("accepts a faithful rewording that keeps every fact", () => {
    const r = checkRewrite(slotOf(BIO), "As a final-year CS student, I enjoy building small, fast tools and ship web apps end to end, from the database schema to the deploy pipeline.", g);
    expect(r).toMatchObject({ ok: true, changed: true });
  });
  it("accepts a rewording of the headline that keeps the technologies", () => {
    expect(checkRewrite(slotOf(HEADLINE, { keys: ["headline"], max: 160, multiline: false }), "Full-stack developer working in TypeScript, Go and AWS", g).ok).toBe(true);
  });
  it("reports unchanged text as unchanged", () => {
    expect(checkRewrite(slotOf(BIO), BIO, g)).toMatchObject({ ok: true, changed: false });
  });
  it("refuses a number that is not in the portfolio", () => {
    const r = checkRewrite(slotOf(BIO), "Final-year CS student who builds small, fast tools. I have shipped 12 web apps end to end, from the database schema to the deploy pipeline.", g);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/adds the number "12"/);
  });
  it("refuses a spelled-out number too", () => {
    const r = checkRewrite(slotOf(BIO), "Final-year CS student who likes building small, fast tools. I have shipped dozens of web apps end to end, from the database schema to the deploy pipeline.", g);
    expect(r.ok).toBe(false);
  });
  it("refuses dropping a number that was there", () => {
    const s = slotOf(SUMMARY + " Used by 300 students.", { keys: ["data", "items", 0, "summary"] });
    const r = checkRewrite(s, "A mobile-first web app students use to rate meals; the mess committee sees weekly trends. Used by many students.", g);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/drops the number "300"/);
  });
  it("refuses a company, product or person that is not in the portfolio", () => {
    const r = checkRewrite(slotOf(BIO), "Final-year CS student who likes building small, fast tools. I ship web apps end to end at Google, from the database schema to the deploy pipeline.", g);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/adds "Google"/);
  });
  it("refuses a made-up technology", () => {
    const r = checkRewrite(slotOf(HEADLINE, { keys: ["headline"], max: 160, multiline: false }), "Full-stack developer · TypeScript, Rust and AWS", g);
    expect(r.ok).toBe(false);
  });
  it("refuses boasts that were not in the original", () => {
    const r = checkRewrite(slotOf(BIO), "Award-winning final-year CS student who likes building small, fast tools. I ship web apps end to end, from the database schema to the deploy pipeline.", g);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/award-winning/);
  });
  it("refuses praise and self-description the person did not write (real Nova Pro output)", () => {
    const h = slotOf(HEADLINE, { keys: ["headline"], max: 160, multiline: false });
    const a = checkRewrite(h, "Full-stack developer proficient in TypeScript, Go, and AWS", g);
    expect(a.ok).toBe(false);
    expect(!a.ok && a.problems.join(" ")).toMatch(/praise \("proficient"\)/);
    const b = checkRewrite(slotOf(BIO), "Final-year CS student passionate about creating efficient, small tools. I develop full-stack web apps, handling everything from database design to deployment pipelines.", g);
    expect(b.ok).toBe(false);
    expect(!b.ok && b.problems.join(" ")).toMatch(/passionate/);
  });
  it("allows a praise word the person already used, and does not match it inside other words", () => {
    const own = buildGround("I am an experienced Go developer. I ship web apps.");
    expect(checkRewrite(slotOf("I am an experienced Go developer. I ship web apps."), "As an experienced Go developer, I ship web apps.", own).ok).toBe(true);
    const plain = buildGround("I run experiments in Go and ship web apps to production every week.");
    expect(checkRewrite(slotOf("I run experiments in Go and ship web apps to production every week."), "Every week I ship web apps to production and run experiments in Go.", plain).ok).toBe(true);
  });
  it("refuses text that is far shorter, far longer or over the limit", () => {
    expect(checkRewrite(slotOf(BIO), "Student who builds tools.", g).ok).toBe(false);
    expect(checkRewrite(slotOf(BIO), `${BIO} ${BIO} ${BIO}`, g).ok).toBe(false);
    expect(checkRewrite(slotOf(HEADLINE, { max: 50, multiline: false }), `${HEADLINE} and a lot more words`, g).ok).toBe(false);
  });
  it("refuses a rewrite whose words are mostly new", () => {
    const r = checkRewrite(slotOf(BIO), "Passionate engineer delivering scalable enterprise solutions through disciplined collaboration, constant curiosity and relentless innovation daily.", g);
    expect(r.ok).toBe(false);
  });
  it("refuses an empty answer", () => {
    expect(checkRewrite(slotOf(BIO), "   ", g).ok).toBe(false);
    expect(checkRewrite(slotOf(BIO), null, g).ok).toBe(false);
  });
  it("does not mistake I, I'm or the first word of a sentence for a new name", () => {
    const r = checkRewrite(slotOf(BIO), "I'm a final-year CS student who likes building small, fast tools. Building web apps end to end, from the database schema to the deploy pipeline, is what I do.", g);
    expect(r).toMatchObject({ ok: true });
  });
});

describe("cleaning the model's text", () => {
  it("removes markdown emphasis, headings, code ticks and wrapping quotes", () => {
    expect(cleanText('"**Hello** __there__ `friend`"', "x", false)).toBe("Hello there friend");
    expect(cleanText("# Title\nbody", "x", true)).toBe("Title\nbody");
  });
  it("keeps bullets only when the original used them", () => {
    expect(cleanText("- one\n- two", "plain", true)).toBe("one\ntwo");
    expect(cleanText("- one\n- two", "- a\n- b", true)).toBe("- one\n- two");
  });
  it("keeps paragraph breaks in long text and flattens single-line fields", () => {
    expect(cleanText("a\n\n\n\nb", "x", true)).toBe("a\n\nb");
    expect(cleanText("a\nb", "x", false)).toBe("a b");
  });
});

describe("regrouping skills", () => {
  const original = skillGroups(block(makeDoc(), "skills"));
  it("accepts a regrouping and restores the original spelling of each skill", () => {
    const r = checkSkills(original, [
      { name: "Backend", items: ["go", "sql", "node.js", "PYTHON"] },
      { name: "Frontend", items: ["React", "next.js", "typescript"] },
    ]);
    expect(r).toMatchObject({ ok: true, changed: true });
    if (r.ok) expect(r.groups[0].items).toEqual(["Go", "SQL", "Node.js", "Python"]);
  });
  it("refuses a skill that was not there", () => {
    const r = checkSkills(original, [{ name: "All", items: ["TypeScript", "Go", "Python", "SQL", "Next.js", "React", "Node.js", "Rust"] }]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/added the skill "Rust"/);
  });
  it("refuses dropping or repeating a skill", () => {
    expect(checkSkills(original, [{ name: "All", items: ["TypeScript", "Go"] }]).ok).toBe(false);
    const dup = checkSkills(original, [{ name: "A", items: ["TypeScript", "Go", "Python", "SQL", "Next.js", "React", "Node.js"] }, { name: "B", items: ["Go"] }]);
    expect(dup.ok).toBe(false);
  });
  it("refuses a regrouping that leaves several skills in groups of one (real Nova Pro output)", () => {
    const r = checkSkills(original, [
      { name: "Programming Languages", items: ["TypeScript", "Go", "Python"] },
      { name: "Query Language", items: ["SQL"] },
      { name: "Web Frameworks", items: ["Next.js", "React"] },
      { name: "Backend Framework", items: ["Node.js"] },
    ]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/group of its own/);
  });
  it("refuses even one new group of a single skill, but keeps one that was already alone", () => {
    const one = checkSkills(original, [
      { name: "Languages", items: ["TypeScript", "Go", "Python", "SQL"] },
      { name: "Web", items: ["Next.js", "React"] },
      { name: "Runtime", items: ["Node.js"] },
    ]);
    expect(one.ok).toBe(false);
    const lone = [{ name: "Languages", items: ["TypeScript", "Go", "Python"] }, { name: "Container", items: ["Docker"] }];
    const kept = checkSkills(lone, [{ name: "Code", items: ["Python", "Go", "TypeScript"] }, { name: "Tools", items: ["Docker"] }]);
    expect(kept.ok).toBe(true);
  });
  it("refuses putting every skill into one group", () => {
    const r = checkSkills(original, [{ name: "All", items: ["TypeScript", "Go", "Python", "SQL", "Next.js", "React", "Node.js"] }]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems.join(" ")).toMatch(/one group/);
  });
  it("refuses numbers in group names and empty answers", () => {
    expect(checkSkills(original, [{ name: "Top 5", items: ["TypeScript", "Go", "Python", "SQL", "Next.js", "React", "Node.js"] }]).ok).toBe(false);
    expect(checkSkills(original, []).ok).toBe(false);
    expect(checkSkills(original, "nope").ok).toBe(false);
  });
});

describe("applying a rewrite to the document", () => {
  it("replaces the profile bio only while it is still what the request saw", () => {
    const doc = makeDoc();
    const ok = applyPatches(doc, [{ target: { kind: "profile" }, keys: ["bio"], before: BIO, after: "New bio." }]);
    expect(ok).toMatchObject({ applied: 1, skipped: 0 });
    expect(ok.doc.profile.bio).toBe("New bio.");
    expect(doc.profile.bio).toBe(BIO);
    const edited = { ...doc, profile: { ...doc.profile, bio: "Typed meanwhile" } };
    const skipped = applyPatches(edited, [{ target: { kind: "profile" }, keys: ["bio"], before: BIO, after: "New bio." }]);
    expect(skipped).toMatchObject({ applied: 0, skipped: 1 });
    expect(skipped.doc).toBe(edited);
  });
  it("replaces a project summary by position", () => {
    const doc = makeDoc();
    const b = block(doc, "projects");
    const r = applyPatches(doc, [{ target: { kind: "block", blockId: b.id }, keys: ["data", "items", 1, "summary"], before: "Replaced a paper register with a booking calendar.", after: "Swapped the paper register for a booking calendar." }]);
    expect(r.applied).toBe(1);
    const items = (block(r.doc, "projects").data as { items: { summary: string; title: string }[] }).items;
    expect(items[1].summary).toBe("Swapped the paper register for a booking calendar.");
    expect(items[1].title).toBe("Lab equipment booking");
    expect(items[0].summary).toBe(SUMMARY);
  });
  it("skips a patch whose section was deleted, and refuses unsafe paths", () => {
    const doc = makeDoc();
    const gone = applyPatches(doc, [{ target: { kind: "block", blockId: "nope" }, keys: ["data", "body"], before: "", after: "x" }]);
    expect(gone.skipped).toBe(1);
    const b = block(doc, "about");
    for (const keys of [["__proto__", "x"], ["data", "constructor", "x"], ["data", -1], ["data", 1.5], []] as (string | number)[][]) {
      expect(applyPatches(doc, [{ target: { kind: "block", blockId: b.id }, keys, before: undefined, after: "x" }]).applied).toBe(0);
    }
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
  it("throws when the result would not be a valid document, instead of saving it", () => {
    const doc = makeDoc();
    const b = block(doc, "about");
    expect(() => applyPatches(doc, [{ target: { kind: "block", blockId: b.id }, keys: ["data", "body"], before: "", after: "x".repeat(5000) }])).toThrow(/could not be applied/);
  });
});

describe("what counts as already in the portfolio", () => {
  it("includes wording, titles and skills, but not links, files or ids", () => {
    const doc = makeDoc();
    (block(doc, "projects").data as { items: Record<string, unknown>[] }).items[0].url = "https://secret.example/path";
    const t = docText(doc);
    expect(t).toContain("Hostel mess feedback app");
    expect(t).toContain("Node.js");
    expect(t).not.toContain("secret.example");
  });
  it("matches numbers written with thousands separators", () => {
    const g = buildGround("We handled 12,000 requests.");
    expect(g.numbers.has("12000")).toBe(true);
  });
});

describe("reading the model's answer", () => {
  it("reads the texts however they are wrapped", () => {
    expect([...extractTexts({ texts: [{ id: 1, text: "a" }, { id: "2", text: "b" }] })]).toEqual([[1, "a"], [2, "b"]]);
    expect([...extractTexts([{ id: 1, text: "a" }])]).toEqual([[1, "a"]]);
    expect([...extractTexts({ "1": "a", "2": "b" })]).toEqual([[1, "a"], [2, "b"]]);
    expect([...extractTexts('```json\n{"texts":[{"id":1,"text":"a"}]}\n```')]).toEqual([[1, "a"]]);
    expect([...extractTexts('Sure! {"texts":[{"id":1,"text":"a"}]} Done.')]).toEqual([[1, "a"]]);
  });
  it("ignores nonsense and repeated ids", () => {
    expect(extractTexts("not json").size).toBe(0);
    expect(extractTexts(null).size).toBe(0);
    expect(extractTexts({ texts: [{ id: 0, text: "a" }, { id: -1, text: "b" }, { id: 1, text: "first" }, { id: 1, text: "second" }] }).get(1)).toBe("first");
  });
  it("reads groups from an object or an array", () => {
    expect(extractGroups({ groups: [{ name: "A", items: ["x"] }] })).toEqual([{ name: "A", items: ["x"] }]);
    expect(extractGroups([{ name: "A", items: [] }])).toEqual([{ name: "A", items: [] }]);
    expect(extractGroups('```\n{"groups":[]}\n```')).toEqual([]);
    expect(extractGroups(7)).toBeNull();
  });
  it("repairs the JSON slips Amazon Nova Pro really made in live runs", () => {
    const one = { texts: [{ id: 1, text: "Seeking SDE internships for the summer of 2027." }] };
    const real = [
      '{"texts":[{"id":1,"text":"Seeking SDE internships for the summer of 2027."}]]}',
      '{"texts":[{"id":1,"text":"Seeking SDE internships for the summer of 2027."}]}}',
      '{"texts":[{"id":1,"text":"Seeking SDE internships for the summer of 2027."}]};',
      '{"texts":[{"id":1,"text":"Seeking SDE internships for the summer of 2027."}]',
      '{"texts":[{"id":1,"text":"Seeking SDE internships for the summer of 2027."}],}',
      "{\"texts\":[{\"id\":1,\"text\":\"Seeking SDE internships for the summer of 2027.\"}]'}",
    ];
    for (const r of real) expect(parseLooseJson(r)).toEqual(one);
    expect([...extractTexts('{"texts":[{"id":1,"text":"a"},{"id":2,"text":"b"}]\'}')]).toEqual([[1, "a"], [2, "b"]]);
  });
  it("keeps quotes, apostrophes and braces inside the text while repairing", () => {
    const v = parseLooseJson('{"texts":[{"id":1,"text":"It\'s a \\"fast\\" tool; use {x} and [y]."}]]}') as { texts: { text: string }[] };
    expect(v.texts[0].text).toBe("It's a \"fast\" tool; use {x} and [y].");
  });
  it("refuses an answer that was cut off in the middle of a sentence", () => {
    expect(parseLooseJson('{"texts":[{"id":1,"text":"This year, I lea')).toBeNull();
    expect(extractTexts('{"texts":[{"id":1,"text":"This year, I lea').size).toBe(0);
  });
  it("parses JSON inside a code fence", () => {
    expect(parseLooseJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseLooseJson("nothing here")).toBeNull();
  });
});
