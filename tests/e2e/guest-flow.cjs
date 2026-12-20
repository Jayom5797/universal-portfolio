// End-to-end check of the guest flow and the example pages in real Chromium.
// Run from C:\Users\DELL\tools\playwright:  node "<repo>\tests\e2e\guest-flow.cjs" http://localhost:3000
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const shots = process.argv[3] || ".";

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(String(e)));
  const results = [];
  const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " · " + detail : ""}`); };

  await p.goto(base, { waitUntil: "networkidle" });
  check("landing renders the Prism tagline", /Your work has a\s+spectrum\.\s+Let it show\./.test(await p.locator("h1").first().innerText()));
  await p.screenshot({ path: `${shots}/landing.png`, fullPage: false });

  // Example CAD page: GLB viewer element and STL canvas appear.
  await p.goto(`${base}/examples/mechanical`, { waitUntil: "networkidle" });
  const mvLoaded = await p.waitForSelector('[data-model-loaded="true"]', { timeout: 30000 }).then(() => true).catch(() => false);
  check("GLB model loads in the 3D viewer", mvLoaded);
  const parts = Number(await p.locator('[data-model-loaded="true"]').first().getAttribute("data-model-parts"));
  check("GLB assembly is split into parts for the exploded view", parts > 1, `${parts} parts`);
  const canvasCount = await p.locator(".pf canvas").count();
  check("STL renders to a WebGL canvas + PDF canvas", canvasCount >= 2, `${canvasCount} canvases`);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${shots}/example-mechanical.png`, fullPage: true });

  for (const id of ["developer", "architecture", "research", "teaching", "finance", "winter-wrap"]) {
    await p.goto(`${base}/examples/${id}`, { waitUntil: "networkidle" });
    check(`example ${id} renders`, (await p.locator(".pf-section").count()) >= 4);
  }
  await p.screenshot({ path: `${shots}/example-wrap.png`, fullPage: false });

  // Guest editor: onboarding -> editor.
  await p.goto(`${base}/editor?preset=developer`, { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Open Prism Builder" }).click();
  await p.waitForSelector('[aria-label="Facets"]');
  check("guest editor opens", true);

  // Edit profile name.
  await p.getByRole("tab", { name: /Profile/ }).click();
  await p.getByLabel("Full name").fill("Test Person");
  await p.waitForTimeout(1200);
  check("profile edit reflected in preview", (await p.locator(".pf-h1").first().innerText()) === "Test Person");

  // Theme switch keeps content.
  await p.getByRole("tab", { name: /Theme/ }).click();
  const before = await p.locator(".pf main").innerText();
  await p.getByRole("button", { name: /Editorial/ }).click();
  await p.getByRole("button", { name: "dark" }).click();
  const after = await p.locator(".pf main").innerText();
  check("theme switch changes look, not content", before === after && (await p.locator(".pf").getAttribute("data-theme")) === "editorial");

  // Keyboard reorder: move the 2nd section up.
  await p.getByRole("tab", { name: /Facets/ }).click();
  const labelsBefore = await p.locator('[aria-label="Facets"] li').allInnerTexts();
  const handle = p.getByRole("button", { name: /^Reorder / }).nth(1);
  await handle.focus();
  await p.keyboard.press("Space"); await p.waitForTimeout(200);
  await p.keyboard.press("ArrowUp"); await p.waitForTimeout(200);
  await p.keyboard.press("Space"); await p.waitForTimeout(500);
  const labelsAfter = await p.locator('[aria-label="Facets"] li').allInnerTexts();
  check("keyboard reorder moves a section", labelsAfter[0] === labelsBefore[1], `${labelsBefore[1]?.trim()} now first`);

  // Hide a section.
  const visibleBefore = await p.locator(".pf main > section").count();
  await p.getByRole("button", { name: /^Hide / }).first().click();
  await p.waitForTimeout(300);
  check("hide removes section from preview", (await p.locator(".pf main > section").count()) === visibleBefore - 1);

  // Add a block.
  await p.getByRole("button", { name: "Add facet" }).click();
  await p.getByRole("button", { name: /3D model viewer/ }).click();
  check("add block opens its form", await p.getByText("Model file (.glb or .stl").isVisible());

  // Guest upload is refused with a usable message.
  const fileInput = p.locator('input[type=file]').first();
  await fileInput.setInputFiles({ name: "part.step", mimeType: "application/octet-stream", buffer: Buffer.from("ISO-10303-21;") });
  check("unsupported file gets a validation message", await p.getByRole("alert").first().innerText().then((t) => /isn't supported/.test(t)));

  // Reload persists.
  await p.waitForTimeout(1500);
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForSelector(".pf-h1");
  check("guest draft survives reload", (await p.locator(".pf-h1").first().innerText()) === "Test Person" && (await p.locator(".pf").getAttribute("data-theme")) === "editorial");

  // Invalid URL blocks save with a message.
  await p.getByRole("tab", { name: /Facets/ }).click();
  await p.locator('[aria-label="Facets"] li').filter({ hasText: "Hero / profile" }).locator("button").nth(1).click();
  await p.getByLabel("Button link").fill("javascript:alert(1)");
  await p.waitForTimeout(400);
  check("unsafe link is rejected", await p.getByText(/Not saved:/).isVisible());
  await p.getByLabel("Button link").fill("https://example.com");
  await p.screenshot({ path: `${shots}/editor-desktop.png` });

  // Mobile: no horizontal overflow on public-style pages.
  for (const path of ["/", "/examples/mechanical", "/examples/finance", "/editor"]) {
    const m = await b.newPage({ viewport: { width: 390, height: 844 } });
    await m.goto(base + path, { waitUntil: "networkidle" });
    await m.waitForTimeout(800);
    const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow at 390px: ${path}`, overflow <= 0, `overflow ${overflow}px`);
    if (path === "/examples/mechanical") await m.screenshot({ path: `${shots}/mobile-mechanical.png`, fullPage: false });
    await m.close();
  }

  const relevant = errors.filter((e) => !/favicon|Download the React DevTools/.test(e));
  check("no console/page errors", relevant.length === 0, relevant.slice(0, 5).join(" | "));
  await b.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
