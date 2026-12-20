import type { AssetKind } from "@/blocks/definitions";

/** Upload kinds: the facet asset kinds plus résumés, which feed Prism AI and never appear in a portfolio. */
export type UploadKind = AssetKind | "resume";
export const uploadKinds = ["model", "document", "image", "resume"] as const;

const MB = 1024 * 1024;

/** Upload rules shared by the browser (early feedback) and the server (enforcement). */
export const uploadRules: Record<UploadKind, { maxBytes: number; types: Record<string, string>; label: string }> = {
  model: { maxBytes: 25 * MB, types: { glb: "model/gltf-binary", stl: "model/stl" }, label: ".glb or .stl, up to 25 MB" },
  document: { maxBytes: 10 * MB, types: { pdf: "application/pdf" }, label: ".pdf, up to 10 MB" },
  resume: { maxBytes: 10 * MB, types: { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }, label: ".pdf or .docx, up to 10 MB" },
  image: { maxBytes: 5 * MB, types: { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }, label: ".png, .jpg or .webp, up to 5 MB" },
};

export function extOf(name: string) {
  return (name.split(".").pop() ?? "").toLowerCase();
}

export type CheckResult = { ok: true; mime: string; ext: string } | { ok: false; error: string };

export function checkFile(kind: UploadKind, name: string, size: number): CheckResult {
  const rule = uploadRules[kind];
  const ext = extOf(name);
  const mime = rule.types[ext];
  if (!mime) return { ok: false, error: `This file type isn't supported here. Use ${rule.label}.` };
  if (size <= 0) return { ok: false, error: "The file is empty." };
  if (size > rule.maxBytes) return { ok: false, error: `The file is ${(size / MB).toFixed(1)} MB. The limit is ${rule.maxBytes / MB} MB.` };
  return { ok: true, mime, ext };
}

/** Checks the file's real content (magic bytes) matches its claimed type. */
export function sniff(ext: string, head: Uint8Array, size: number): string | null {
  const ascii = (a: number, b: number) => String.fromCharCode(...head.slice(a, b));
  switch (ext) {
    case "glb": return ascii(0, 4) === "glTF" ? null : "This is not a valid GLB file (missing glTF header).";
    case "pdf": return ascii(0, 5) === "%PDF-" ? null : "This is not a valid PDF file.";
    case "docx": {
      // A .docx is a ZIP archive; its first entries name [Content_Types].xml, _rels/ or word/.
      const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4;
      const text = ascii(0, head.length);
      return isZip && /\[Content_Types\]\.xml|word\/|_rels\//.test(text) ? null : "This is not a valid Word (.docx) file.";
    }
    case "png": return head[0] === 0x89 && ascii(1, 4) === "PNG" ? null : "This is not a valid PNG image.";
    case "jpg":
    case "jpeg": return head[0] === 0xff && head[1] === 0xd8 ? null : "This is not a valid JPEG image.";
    case "webp": return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP" ? null : "This is not a valid WebP image.";
    case "stl": {
      if (ascii(0, 5).toLowerCase() === "solid" && /facet|endsolid/i.test(ascii(0, head.length))) return null;
      if (head.length >= 84) {
        const triangles = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(80, true);
        if (84 + triangles * 50 === size) return null;
      }
      return "This is not a valid STL file.";
    }
    default: return "Unsupported file type.";
  }
}
