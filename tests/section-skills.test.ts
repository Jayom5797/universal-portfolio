import { describe, expect, it } from "vitest";
import { blockDefinitions, type Field } from "@/blocks/definitions";
import { DETAILS_MAX, lengthLine, sectionSkills, skillFor, toneLine, LENGTHS, TONES } from "@/lib/ai/section-skills";

/** Finds a field by name in the block's declared fields. */
const field = (fields: Field[], key: string) => fields.find((f) => f.name === key);

describe("section skills match the real sections", () => {
  it("there is one skill for every section type, and no skill for a type that does not exist", () => {
    const types = blockDefinitions.map((d) => d.type).sort();
    expect(Object.keys(sectionSkills).sort()).toEqual(types);
  });

  it("every skill that writes something explains itself", () => {
    for (const s of Object.values(sectionSkills)) {
      expect(s.purpose.length, s.type).toBeGreaterThan(10);
      if (s.create !== "none") {
        expect(s.detailsHint.length, `${s.type} needs a details hint`).toBeGreaterThan(15);
        expect(s.template.length, `${s.type} needs a template`).toBeGreaterThan(0);
      }
    }
  });

  it("a skill that adds entries describes a real list, with real fields and the right limits", () => {
    for (const s of Object.values(sectionSkills).filter((x) => x.create === "list")) {
      const def = blockDefinitions.find((d) => d.type === s.type)!;
      const spec = s.entry!;
      expect(spec, `${s.type} has no entry spec`).toBeTruthy();
      const list = field(def.fields, spec.list);
      expect(list?.kind, `${s.type}.${spec.list} is not a list`).toBe("list");
      if (list?.kind !== "list") continue;
      expect(spec.max, `${s.type} list limit`).toBe(list.max);
      for (const f of spec.fields) {
        const real = field(list.fields, f.key);
        expect(real, `${s.type} has no field "${f.key}"`).toBeTruthy();
        // Files and links can never be written by the AI.
        expect(["asset", "url"], `${s.type}.${f.key} must not be a file or link`).not.toContain(real!.kind);
        if (f.kind === "select") {
          expect(real!.kind).toBe("select");
          if (real!.kind === "select") expect(f.options, `${s.type}.${f.key}`).toEqual(real!.options.map((o) => o.value));
          expect(f.options).toContain(f.fallback);
        }
        if (f.kind === "tags") expect(real!.kind).toBe("tags");
        if (f.kind === "fact" || f.kind === "prose") expect(["text", "textarea"], `${s.type}.${f.key}`).toContain(real!.kind);
      }
      for (const k of spec.idKeys) expect(spec.fields.map((f) => f.key), `${s.type} idKey ${k}`).toContain(k);
    }
  });

  it("the limits in a skill never exceed what the real schema accepts", () => {
    for (const s of Object.values(sectionSkills).filter((x) => x.create === "list")) {
      const def = blockDefinitions.find((d) => d.type === s.type)!;
      for (const f of s.entry!.fields) {
        if (f.kind === "select" || f.kind === "tags") continue;
        // A value of exactly the skill's limit must be accepted by the section's own schema.
        const entry = { [f.key]: "x".repeat(f.max) };
        const r = def.schema.safeParse({ [s.entry!.list]: [entry] });
        expect(r.success, `${s.type}.${f.key} at ${f.max} characters`).toBe(true);
        const over = def.schema.safeParse({ [s.entry!.list]: [{ [f.key]: "x".repeat(f.max + 1) }] });
        expect(over.success, `${s.type}.${f.key} at ${f.max + 1} characters should be refused`).toBe(false);
      }
    }
  });

  it("sections that hold files, numbers or other people's words never create content", () => {
    for (const type of ["gallery", "chart", "testimonials", "links", "repos"]) expect(skillFor(type)?.create, type).toBe("none");
  });

  it("no skill can create a link, a file or an email address", () => {
    for (const s of Object.values(sectionSkills)) {
      const keys = s.entry?.fields.map((f) => f.key) ?? [];
      for (const bad of ["url", "repoUrl", "image", "file", "doi", "email", "ctaUrl"]) expect(keys, s.type).not.toContain(bad);
    }
  });
});

describe("tone and length instructions", () => {
  it("every option has its own sentence", () => {
    expect(new Set(TONES.map(toneLine)).size).toBe(3);
    expect(new Set(LENGTHS.map((l) => lengthLine(l, false))).size).toBe(3);
    expect(new Set(LENGTHS.map((l) => lengthLine(l, true))).size).toBe(3);
  });
  it("the details limit is the one the panel and the route share", () => {
    expect(DETAILS_MAX).toBe(1500);
  });
});
