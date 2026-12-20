// Copies the PDF.js worker and its decoder assets into public/ so the browser loads them from this site
// (no CDN, CSP-friendly). Without wasm/, iccs/, cmaps/ and standard_fonts/, PDF.js 6 cannot decode some
// images (for example colour-managed JPEGs in CAD drawing exports) and draws a blank page.
import { cpSync, copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const root = join(require.resolve("pdfjs-dist/package.json"), "..");
mkdirSync(join("public", "pdfjs"), { recursive: true });
copyFileSync(join(root, "build", "pdf.worker.min.mjs"), join("public", "pdf.worker.min.mjs"));
for (const dir of ["wasm", "iccs", "cmaps", "standard_fonts"]) {
  cpSync(join(root, dir), join("public", "pdfjs", dir), { recursive: true });
}
// Draco decoder for compressed GLB files (CAD exports often use it).
const draco = join("node_modules", "three", "examples", "jsm", "libs", "draco", "gltf");
mkdirSync(join("public", "draco"), { recursive: true });
for (const f of ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]) copyFileSync(join(draco, f), join("public", "draco", f));
console.log("copied pdf.worker.min.mjs, pdfjs/{wasm,iccs,cmaps,standard_fonts} and draco/");
