// Regression test: uploading a PDF in a CAD portfolio crashed the editor ("This page couldn't load")
// because PDF.js 6 has no destroy() on the document proxy. Fails if the editor crashes, the upload shows
// an error, or the preview has no canvas. Optional extra args: paths of your own PDFs to try.
// Generates realistic PDFs with Chromium (multi-page vector drawing, and one with an embedded image),
// signs up a test user on the target backend, uploads each into the Drawing block and records page errors.
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const stamp = Date.now().toString(36);

(async () => {
  const b = await chromium.launch();
  // 1. Make test PDFs with Chromium's own PDF writer.
  const gen = await b.newPage();
  const lines = Array.from({ length: 60 }, (_, i) => `<line x1="${20 + i * 12}" y1="20" x2="${700 - i * 9}" y2="500" stroke="#123" stroke-width="0.6"/>`).join("");
  await gen.setContent(`<h1>GA drawing BRKT-02</h1>${[1, 2, 3].map((n) => `<section style="page-break-after:always"><h2>Sheet ${n}/3</h2><svg width="720" height="520" viewBox="0 0 720 520"><rect x="10" y="10" width="700" height="500" fill="none" stroke="#000"/>${lines}<circle cx="360" cy="260" r="${40 * n}" fill="none" stroke="#c00"/></svg></section>`).join("")}`);
  const vectorPdf = path.join(os.tmpdir(), "BRKT-02 GA Drawing.PDF");
  fs.writeFileSync(vectorPdf, await gen.pdf({ format: "A4", landscape: true }));
  const png = await gen.screenshot({ fullPage: true });
  await gen.setContent(`<h1>Scanned drawing</h1><img style="width:100%" src="data:image/png;base64,${png.toString("base64")}">`);
  const rasterPdf = path.join(os.tmpdir(), "scan.pdf");
  fs.writeFileSync(rasterPdf, await gen.pdf({ format: "A4" }));
  await gen.close();
  console.log("pdfs:", fs.statSync(vectorPdf).size, fs.statSync(rasterPdf).size, "bytes");

  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.stack || e}`));
  p.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));

  const email = `up-check-pdf-${stamp}@example.com`;
  console.log("test user:", email);
  await p.goto(`${base}/signup`, { waitUntil: "networkidle" });
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(`T3st-${stamp}-pw`);
  await p.locator("main").getByRole("button", { name: "Create account" }).click();
  await p.waitForURL(/\/dashboard/);
  await p.getByRole("button", { name: "New Prism Portfolio" }).click();
  await p.getByRole("button", { name: /Build Manually/ }).click();
  await p.getByRole("button", { name: /Mechanical \/ CAD Engineer/ }).click();
  await p.getByLabel("3 · Prism Profile address").fill(`pdf-${stamp}`);
  await p.getByRole("button", { name: /Create and open Prism Builder/ }).click();
  await p.waitForURL(/\/edit\//);
  await p.waitForSelector('[aria-label="Facets"]');

  const extra = process.argv.slice(3);
  let failures = 0;
  for (const file of extra.length ? extra : [vectorPdf, rasterPdf]) {
    errors.length = 0;
    await p.locator('[aria-label="Facets"] li').filter({ hasText: "Drawing" }).locator("button").nth(1).click();
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.waitForTimeout(12000);
    const crashed = await p.getByText("This page couldn't load").isVisible().catch(() => false);
    const alert = await p.locator("p[role=alert]").first().innerText().catch(() => "");
    const canvas = await p.locator(".pf canvas").count();
    console.log(`${path.basename(file)} → crashed=${crashed} alert="${alert}" canvases=${canvas}`);
    errors.forEach((e) => console.log("  ", e.slice(0, 700)));
    const pageErrors = errors.filter((e) => e.startsWith("pageerror"));
    const ok = !crashed && !alert && canvas > 0 && pageErrors.length === 0;
    if (!ok) failures++;
    console.log(ok ? "PASS" : "FAIL", path.basename(file));
    if (crashed) { await p.goBack(); await p.reload(); await p.waitForSelector('[aria-label="Facets"]'); }
    else await p.getByRole("button", { name: "All facets" }).click();
  }
  await b.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
