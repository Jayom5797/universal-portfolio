// Checks the editor's data tools: GitHub import (real public API, user "octocat"), the invalid-username
// message, and CSV import into a chart with a line-numbered error for bad input.
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(60000);
  const ok = [];
  const check = (n, v, d = "") => { ok.push(v); console.log(`${v ? "PASS" : "FAIL"} ${n}${d ? " · " + d : ""}`); };
  const status = () => p.locator("p[role=status]").first().innerText();

  await p.goto(`${base}/editor?preset=developer`, { waitUntil: "networkidle" });
  await p.getByRole("button", { name: "Open the editor" }).click();
  await p.locator('[aria-label="Sections"] li').filter({ hasText: "Repositories" }).locator("button").nth(1).click();

  await p.getByLabel("GitHub username").fill("this-user-should-not-exist-zz9-0001");
  await p.getByRole("button", { name: /Import from GitHub/ }).click();
  await p.locator("p[role=status]").first().waitFor();
  const bad = await status();
  check("unknown GitHub user gives a clear message", /no user|rate limit/i.test(bad), bad);

  await p.getByLabel("GitHub username").fill("octocat");
  await p.getByRole("button", { name: /Import from GitHub/ }).click();
  await p.waitForFunction(() => /Imported|rate limit|No public/i.test(document.querySelector("p[role=status]")?.textContent ?? ""));
  const good = await status();
  const cards = await p.locator(".pf .pf-grid a h3").allInnerTexts();
  check("GitHub import fills repository cards", /Imported/.test(good) && cards.length > 0, `${good} · ${cards.slice(0, 3).join(", ")}`);

  await p.getByRole("button", { name: "All sections" }).click();
  await p.getByRole("button", { name: "Add section" }).click();
  await p.getByRole("button", { name: /Chart & KPIs/ }).click();
  await p.getByLabel("Paste CSV (label,value per line)").fill("month,value\nJan,10\nFeb,oops");
  await p.getByRole("button", { name: "Use this data" }).click();
  check("bad CSV reports the line", /Line 3/.test(await status()), await status());
  await p.getByLabel("Paste CSV (label,value per line)").fill("month,value\nJan,10\nFeb,14\nMar,9");
  await p.getByRole("button", { name: "Use this data" }).click();
  check("CSV loads chart points", /Loaded 3 points/.test(await status()));
  await p.waitForTimeout(800);
  check("chart renders bars", (await p.locator(".recharts-bar-rectangle").count()) >= 3);

  await b.close();
  process.exit(ok.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
