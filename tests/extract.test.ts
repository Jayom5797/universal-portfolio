import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractFromBytes } from "@/lib/server/ai/extract";

const dir = path.join(__dirname, "fixtures", "resumes");
const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const norm = (s: string) => s.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").toLowerCase();

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

const files = [
  ["dev-arjun-nair", PDF, "pdf"],
  ["mech-kavya-reddy", PDF, "pdf"],
  ["research-sameer-khan", DOCX, "docx"],
  ["teach-meera-joshi", DOCX, "docx"],
] as const;

// The first PDF or DOCX read loads its parser, which can take several seconds on a busy machine.
describe("résumé text extraction", { timeout: 30_000 }, () => {
  for (const [name, mime, ext] of files) {
    it(`${name}.${ext}: every name, employer, date and sentence comes through`, async () => {
      const expected = JSON.parse(readFileSync(path.join(dir, `${name}.json`), "utf8")) as Record<string, unknown>;
      delete expected.file;
      const r = await extractFromBytes(readFileSync(path.join(dir, `${name}.${ext}`)), mime);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const text = norm(r.text);
      // The fixtures were saved through a text encoding that mangles a few symbols, so compare words and numbers.
      const words = (s: string) => norm(s).split(/[^a-z0-9.+#@/-]+/).filter((w) => w.length > 1 && /[a-z0-9]/.test(w));
      const missing = strings(expected).flatMap((s) => words(s)).filter((w) => !text.includes(w));
      expect(missing).toEqual([]);
      expect(r.truncated).toBe(false);
    });
  }

  it("keeps lines apart so headings and entries are not glued together", async () => {
    const r = await extractFromBytes(readFileSync(path.join(dir, "research-sameer-khan.docx")), DOCX);
    expect(r.ok && r.text.split("\n").length).toBeGreaterThan(8);
  });

  it("refuses a file that is not a real PDF or DOCX, with a sentence for the person", async () => {
    for (const mime of [PDF, DOCX]) {
      const r = await extractFromBytes(new TextEncoder().encode("this is not a document ".repeat(20)), mime);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toMatch(/could not be read/);
    }
  });

  it("refuses a damaged file", async () => {
    const pdf = readFileSync(path.join(dir, "dev-arjun-nair.pdf"));
    const docx = readFileSync(path.join(dir, "teach-meera-joshi.docx"));
    expect((await extractFromBytes(pdf.subarray(0, 300), PDF)).ok).toBe(false);
    expect((await extractFromBytes(docx.subarray(0, 400), DOCX)).ok).toBe(false);
  });

  it("says a résumé has no readable text when there is almost none", async () => {
    const tiny = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
    const r = await extractFromBytes(new TextEncoder().encode(tiny), PDF);
    expect(r.ok).toBe(false);
  });
});
