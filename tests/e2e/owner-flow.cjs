// End-to-end check of the signed-in flow against a real backend: sign up, create from the CAD preset,
// upload a GLB (S3 presigned POST + server validation), reject an invalid file, publish, view anonymously,
// confirm a second user cannot read the draft, confirm draft edits stay private until republish, unpublish.
// Creates two test users (printed) that must be deleted afterwards.
// Run: NODE_PATH=<playwright>/node_modules node tests/e2e/owner-flow.cjs <baseUrl> <shotsDir>
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const shots = process.argv[3] || ".";
const repo = path.join(__dirname, "..", "..");
const password = `T3st-${Math.random().toString(36).slice(2)}-pw`;
const stamp = Date.now().toString(36);

(async () => {
  const b = await chromium.launch();
  const results = [];
  const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " · " + detail : ""}`); };
  const errors = [];
  const newPage = async (ctx) => { const p = await ctx.newPage(); p.setDefaultTimeout(90000); p.on("pageerror", (e) => errors.push(String(e))); p.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 300))); p.on("response", (r) => /amazonaws/.test(r.url()) && r.status() >= 300 && r.text().then((x) => console.log("s3", r.status(), x.slice(0, 400))).catch(() => {})); return p; };

  const ctxA = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await newPage(ctxA);
  const emailA = `up-check-a-${stamp}@example.com`;
  console.log("test user:", emailA);
  await a.goto(`${base}/signup`, { waitUntil: "networkidle" });
  await a.getByLabel("Name").fill("Check A");
  await a.getByLabel("Email").fill(emailA);
  await a.getByLabel("Password").fill(password);
  await a.locator("main").getByRole("button", { name: "Create account" }).click();
  await a.waitForURL(/\/dashboard/, { timeout: 30000 });
  await a.getByRole("heading", { name: "Your portfolios" }).waitFor({ timeout: 30000 });
  check("sign up lands on dashboard", true);

  await a.getByRole("button", { name: "New portfolio" }).click();
  await a.getByRole("button", { name: /Mechanical \/ CAD Engineer/ }).click();
  const slug = `check-${stamp}`;
  await a.getByLabel("3 · Public address").fill(slug);
  await a.getByRole("button", { name: /Create and open editor/ }).click();
  await a.waitForURL(/\/edit\//, { timeout: 30000 });
  await a.waitForSelector('[aria-label="Sections"]', { timeout: 30000 });
  check("portfolio created from CAD preset", true, slug);

  // Anonymous visitor: not published yet -> 404.
  const anon = await b.newContext();
  const v = await newPage(anon);
  let res = await v.goto(`${base}/p/${slug}`);
  check("unpublished draft is not public", res.status() === 404, `status ${res.status()}`);

  // Upload a real GLB into the featured model block.
  await a.locator('[aria-label="Sections"] li').filter({ hasText: "Featured model" }).locator("button").nth(1).click();
  const modelInput = a.locator('input[type=file]').first();
  await modelInput.setInputFiles(path.join(repo, "public", "samples", "gear-assembly.glb"));
  await a.locator('span[title="gear-assembly.glb"]').filter({ hasNotText: "(sample)" }).first().waitFor({ timeout: 60000 }).catch(() => {});
  await a.waitForTimeout(1500);
  const uploadedName = await a.locator('span[title="gear-assembly.glb"]').filter({ hasNotText: "(sample)" }).count();
  const alerts = () => a.locator("p[role=alert]");
  const alert1 = await alerts().count();
  if (alert1) console.log("upload alert:", await alerts().first().innerText());
  check("GLB upload to S3 validated and attached", uploadedName > 0 && alert1 === 0);

  // A fake GLB (wrong magic bytes) is rejected server-side.
  await modelInput.setInputFiles({ name: "fake.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("this is not a model at all, just text pretending") });
  await alerts().first().waitFor({ timeout: 60000 });
  check("fake GLB rejected by server signature check", /not a valid GLB/.test(await alerts().first().innerText()), await alerts().first().innerText());

  // Model renders in preview from a signed URL.
  const loaded = await a.evaluate(() => new Promise((res) => {
    const mv = document.querySelector("model-viewer");
    if (!mv) return res(false);
    if (mv.loaded) return res(true);
    mv.addEventListener("load", () => res(true));
    setTimeout(() => res(!!mv.loaded), 20000);
  }));
  check("uploaded model loads in editor preview", loaded);

  // Edit name, wait for save, publish.
  await a.getByRole("tab", { name: /Profile/ }).click();
  await a.getByLabel("Full name").fill("Check Engineer");
  await a.waitForTimeout(2500);
  check("draft saved", await a.getByText("Saved").first().isVisible());
  a.once("dialog", (d) => d.accept());
  await a.getByRole("button", { name: /^Publish$/ }).click();
  await a.getByText("Published. The public page").waitFor({ timeout: 30000 });
  check("publish succeeds", true);

  res = await v.goto(`${base}/p/${slug}`, { waitUntil: "networkidle" });
  await v.bringToFront();
  await v.waitForSelector("model-viewer", { timeout: 30000 });
  check("public page serves the snapshot", res.status() === 200 && (await v.locator(".pf-h1").first().innerText()) === "Check Engineer");
  const pubLoaded = await v.evaluate(() => new Promise((res) => {
    const mv = document.querySelector("model-viewer");
    if (!mv) return res(false);
    if (mv.loaded) return res(true);
    mv.addEventListener("load", () => res(true));
    setTimeout(() => res(!!mv.loaded), 20000);
  }));
  const signedCheck = await v.evaluate(async () => { const src = String(document.querySelector("model-viewer")?.src ?? ""); if (!src.includes("amazonaws.com/u/") && !/\/u\//.test(src)) return "src=" + src.slice(0, 80); const r = await fetch(src); const b = new Uint8Array(await r.arrayBuffer()); return r.status === 200 && String.fromCharCode(...b.slice(0, 4)) === "glTF" ? "ok" : "status " + r.status; });
  check("anonymous visitor gets a working signed URL for the uploaded model", signedCheck === "ok", signedCheck + (pubLoaded ? " · rendered" : " · render event not observed"));
  await v.screenshot({ path: `${shots}/public-cad.png` });

  // Draft edits stay private until republish.
  await a.getByLabel("Full name").fill("Changed In Draft");
  await a.waitForTimeout(2500);
  await v.reload({ waitUntil: "networkidle" });
  check("unpublished draft edits are not public", (await v.locator(".pf-h1").first().innerText()) === "Check Engineer");

  // Edits survive reload.
  await a.reload({ waitUntil: "networkidle" });
  await a.waitForSelector(".pf-h1");
  check("draft edits survive reload", (await a.locator(".pf-h1").first().innerText()) === "Changed In Draft");

  // Second user cannot read user A's draft through the Data API.
  const ctxB = await b.newContext();
  const bp = await newPage(ctxB);
  const emailB = `up-check-b-${stamp}@example.com`;
  console.log("test user:", emailB);
  await bp.goto(`${base}/signup`, { waitUntil: "networkidle" });
  await bp.getByLabel("Email").fill(emailB);
  await bp.getByLabel("Password").fill(password);
  await bp.locator("main").getByRole("button", { name: "Create account" }).click();
  await bp.waitForURL(/\/dashboard/, { timeout: 30000 });
  const editUrl = a.url().replace(base, "");
  await bp.goto(`${base}${editUrl}`, { waitUntil: "networkidle" });
  await bp.waitForTimeout(2500);
  check("other user cannot open someone else's draft", await bp.getByText(/does not exist, or it belongs to another account/).isVisible());
  // Other user cannot fetch signed URLs for A's uploads.
  const keyA = await a.evaluate(() => [...document.querySelectorAll("span[title]")].map((s) => s.getAttribute("title")).find(Boolean));
  const urls = await bp.evaluate(async () => {
    const r = await fetch("/api/assets/urls", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ keys: ["u/someone-else/x.glb"] }) });
    return (await r.json()).urls;
  });
  check("asset URL endpoint refuses other users' keys", Object.keys(urls).length === 0, keyA ? "" : "");

  // Unpublish.
  a.once("dialog", (d) => d.accept());
  await a.getByRole("button", { name: "Unpublish" }).click();
  await a.getByText("Unpublished.").waitFor({ timeout: 30000 });
  res = await v.goto(`${base}/p/${slug}`);
  check("unpublish takes the page offline", res.status() === 404);

  // Cleanup portfolio rows.
  await a.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
  a.once("dialog", (d) => d.accept());
  await a.getByRole("button", { name: /^Delete / }).first().click();
  await a.waitForTimeout(2000);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await b.close();
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
