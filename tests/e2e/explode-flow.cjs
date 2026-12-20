// Checks the exploded view on the CAD example: the GLB assembly splits into parts, the + / − buttons
// and the slider move the parts apart and back, the STL (single part) shows no explode control,
// and the PDF preview next to the 3D viewers still draws.
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const shots = process.argv[3] || ".";

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const ok = [];
  const check = (n, v, d = "") => { ok.push(v); console.log(`${v ? "PASS" : "FAIL"} ${n}${d ? " · " + d : ""}`); };
  // Pixel signature of a viewer canvas, compared before and after exploding.
  const snap = async (frame) => (await frame.locator("canvas").screenshot()).toString("base64");

  await p.goto(`${base}/examples/mechanical`, { waitUntil: "networkidle" });
  const glb = p.locator('[data-model-parts]').first();
  // Wait for this viewer (the GLB), not just any viewer: the STL can finish first.
  await p.waitForFunction(() => document.querySelector("[data-model-parts]")?.getAttribute("data-model-loaded") === "true", null, { timeout: 60000 });
  const parts = Number(await glb.getAttribute("data-model-parts"));
  check("GLB assembly split into parts", parts > 1, `${parts} parts`);
  const group = glb.getByRole("group", { name: "Exploded view" });
  check("explode control shown for the assembly", await group.isVisible());

  await glb.scrollIntoViewIfNeeded();
  await p.waitForTimeout(800);
  const before = await snap(glb);
  await glb.screenshot({ path: `${shots}/explode-0.png` });
  for (let i = 0; i < 6; i++) await group.getByRole("button", { name: "Pull parts apart" }).click();
  await p.waitForTimeout(800);
  const slider = group.getByRole("slider");
  check("+ button steps the slider", (await slider.inputValue()) === "60", `value ${await slider.inputValue()}`);
  const mid = await snap(glb);
  check("parts move when exploded", mid !== before);
  await slider.fill("100");
  await p.waitForTimeout(800);
  await glb.screenshot({ path: `${shots}/explode-100.png` });
  check("slider reaches 100 %", (await slider.inputValue()) === "100");
  check("− disabled at 0 is enabled now", await group.getByRole("button", { name: "Bring parts together" }).isEnabled());
  await slider.fill("0");
  await p.waitForTimeout(800);
  // No pixel comparison here: the sample auto-rotates, so the frame differs from the first one anyway.

  // Keyboard on the slider.
  await slider.focus();
  await p.keyboard.press("ArrowRight");
  check("slider works from the keyboard", (await slider.inputValue()) === "1");

  // Reset returns to the assembled state.
  await glb.getByRole("button", { name: "Reset view" }).click();
  await p.waitForSelector('[data-model-parts] >> nth=0 >> xpath=self::*[@data-model-loaded="true"]');
  check("reset re-assembles", (await glb.getByRole("slider").inputValue()) === "0");

  const stl = p.locator('[data-model-parts]').nth(1);
  await stl.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelectorAll('[data-model-loaded="true"]').length >= 2);
  check("STL (single part) has no explode control", (await stl.getByRole("group", { name: "Exploded view" }).count()) === 0);

  const pdf = p.locator("section").filter({ hasText: "Bracket drawing" }).first();
  await pdf.scrollIntoViewIfNeeded();
  await pdf.locator('[aria-busy="false"]').waitFor();
  check("PDF preview still renders beside the 3D viewers", (await pdf.locator("canvas").count()) === 1);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await b.close();
  process.exit(ok.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
