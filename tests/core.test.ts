import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { blockDefinitions } from "@/blocks/definitions";
import { collectAssetKeys, createBlock, parseDoc } from "@/lib/doc";
import { docFromPreset, presets } from "@/lib/presets";
import { themeIds } from "@/lib/schema";
import { validateSlug } from "@/lib/portfolios";
import { checkFile, sniff } from "@/lib/uploads";

describe("presets", () => {
  it.each(presets.map((p) => p.id))("%s builds a valid document with and without demo content", (id) => {
    for (const withDemo of [true, false]) {
      const r = parseDoc(docFromPreset(id, withDemo));
      expect(r.ok, r.ok ? "" : r.error).toBe(true);
    }
  });

  it("every preset only uses registered block types", () => {
    const types = new Set(blockDefinitions.map((d) => d.type));
    for (const p of presets) for (const s of p.sections) expect(types.has(s.type), `${p.id}:${s.type}`).toBe(true);
  });

  it("every sample file a preset references exists in public/", () => {
    for (const p of presets) {
      for (const key of collectAssetKeys(docFromPreset(p.id, true))) {
        expect(existsSync(join(process.cwd(), "public", key)), key).toBe(true);
      }
    }
  });

  it("demo content is flagged, user content is not", () => {
    expect(docFromPreset("developer", true).isDemo).toBe(true);
    expect(docFromPreset("developer", false).isDemo).toBe(false);
  });
});

describe("theme independence", () => {
  it("switching themes changes nothing but the theme", () => {
    const doc = docFromPreset("mechanical", true);
    for (const id of themeIds) {
      const switched = { ...doc, theme: { ...doc.theme, id, mode: "dark" as const } };
      const r = parseDoc(switched);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.doc.blocks).toEqual(parseDoc(doc).ok && (parseDoc(doc) as { doc: typeof doc }).doc.blocks);
        expect(r.doc.profile).toEqual(doc.profile);
      }
    }
  });
});

describe("validation", () => {
  it("rejects unknown block types instead of dropping them", () => {
    const doc = docFromPreset("blank", false);
    const r = parseDoc({ ...doc, blocks: [...doc.blocks, { id: "x", type: "nope", visible: true, title: "", data: {} }] });
    expect(r.ok).toBe(false);
  });

  it("rejects javascript: URLs", () => {
    const doc = docFromPreset("blank", false);
    const bad = { ...doc, profile: { ...doc.profile, links: [{ label: "x", url: "javascript:alert(1)" }] } };
    expect(parseDoc(bad).ok).toBe(false);
  });

  it("rejects malformed DOIs", () => {
    const block = createBlock("publications", undefined, { items: [{ title: "t", doi: "not-a-doi" }] });
    const doc = { ...docFromPreset("blank", false), blocks: [block] };
    expect(parseDoc(doc).ok).toBe(false);
  });

  it("validates slugs", () => {
    expect(validateSlug("aarav-mehta").ok).toBe(true);
    expect(validateSlug("ab").ok).toBe(false);
    expect(validateSlug("-bad").ok).toBe(false);
    expect(validateSlug("dashboard").ok).toBe(false);
    expect(validateSlug("Has Space").ok).toBe(false);
  });
});

describe("uploads", () => {
  it("enforces size limits: 25 MB models, 10 MB PDFs", () => {
    expect(checkFile("model", "a.glb", 25 * 1024 * 1024).ok).toBe(true);
    expect(checkFile("model", "a.glb", 25 * 1024 * 1024 + 1).ok).toBe(false);
    expect(checkFile("document", "a.pdf", 10 * 1024 * 1024 + 1).ok).toBe(false);
    expect(checkFile("model", "a.step", 100).ok).toBe(false);
    expect(checkFile("image", "a.svg", 100).ok).toBe(false);
  });

  it("checks real file signatures of the bundled samples", () => {
    const read = (f: string) => readFileSync(join(process.cwd(), "public", "samples", f));
    const glb = read("gear-assembly.glb");
    expect(sniff("glb", glb.subarray(0, 512), glb.length)).toBeNull();
    const stl = read("bracket.stl");
    expect(sniff("stl", stl.subarray(0, 512), stl.length)).toBeNull();
    const pdf = read("drawing-sample.pdf");
    expect(sniff("pdf", pdf.subarray(0, 512), pdf.length)).toBeNull();
  });

  it("rejects a file whose content does not match its extension", () => {
    const fake = new TextEncoder().encode("<html>not a model</html>");
    expect(sniff("glb", fake, fake.length)).not.toBeNull();
    expect(sniff("pdf", fake, fake.length)).not.toBeNull();
    expect(sniff("stl", fake, fake.length)).not.toBeNull();
  });
});
