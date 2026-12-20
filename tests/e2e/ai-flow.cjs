// End-to-end test of Prism AI with the real model: sign up → Build with Prism AI → upload résumé →
// answer → template → edit by instruction (theme, move, undo) → manual editing still works → reload keeps
// portfolio and conversation → publish with confirmation → public page. Runs once per fictional résumé.
// Also checks that employers and institutions shown in the portfolio appear in the source résumé.
// Creates @example.com test users; delete them afterwards. Run against local or preview, not production.
// Usage: node tests/e2e/ai-flow.cjs <baseUrl> <shotsDir> [résumé file names...]
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const shots = process.argv[3] || ".";
const dir = path.join(__dirname, "..", "fixtures", "resumes");
const only = process.argv.slice(4);
const files = (only.length ? only : fs.readdirSync(dir).filter((f) => /\.(pdf|docx)$/.test(f)));

async function turn(p, text) {
  const box = p.getByLabel("Message Prism AI");
  if (text) await box.fill(text);
  await p.getByRole("button", { name: "Send" }).click();
  await p.getByRole("button", { name: "Stop" }).waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  await p.getByRole("button", { name: "Stop" }).waitFor({ state: "detached", timeout: 150000 });
  await p.waitForTimeout(600);
  // Print what Prism AI said and what each operation really did, for diagnosis.
  const replies = await p.locator(".space-y-2 > div > p.whitespace-pre-wrap").allInnerTexts();
  const lists = await p.locator('[aria-label="Changes made"]').allInnerTexts();
  console.log(`  > ${text || "(attachment)"}\n  < ${(replies[replies.length - 1] || "").slice(0, 300).replace(/\n/g, " ")}\n  = ${(lists[lists.length - 1] || "(no changes)").replace(/\n/g, " | ")}`);
  return { outcomes: lists[lists.length - 1] || "" };
}
const headings = (p) => p.locator(".pf main > section h2").allInnerTexts();

(async () => {
  const b = await chromium.launch();
  const summary = [];
  for (const file of files) {
    const person = JSON.parse(fs.readFileSync(path.join(dir, file.replace(/\.(pdf|docx)$/, ".json")), "utf8"));
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    const results = [];
    const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} [${person.title}] ${name}${detail ? " · " + detail : ""}`); };
    const stamp = Date.now().toString(36);
    const email = `up-check-ai-${stamp}@example.com`;
    console.log("test user:", email);
    try {
      await p.goto(`${base}/signup?from=ai`, { waitUntil: "networkidle" });
      await p.getByLabel("Email").fill(email);
      await p.getByLabel("Password").fill(`T3st-${stamp}-pw`);
      await p.locator("main").getByRole("button", { name: "Create account" }).click();
      await p.waitForURL(/\/dashboard/);
      const slug = `ai-${stamp}`;
      await p.getByLabel("Prism Profile address").fill(slug);
      await p.getByRole("button", { name: "Start with Prism AI" }).click();
      await p.waitForURL(/\/edit\/.*ai=1/);
      await p.getByText("Build your Prism by talking").waitFor();
      check("Build with Prism AI opens the conversation", true);

      // 1. Résumé upload and extraction.
      await p.locator('input[type=file][aria-label="Attach files"]').setInputFiles(path.join(dir, file));
      await p.locator('[data-upload="ready"]').first().waitFor({ timeout: 60000 });
      const t0 = Date.now();
      const r1 = await turn(p, "");
      const name = await p.locator(".pf-h1").first().innerText();
      check("résumé read and name filled", name.replace(/^Dr\.?\s*/i, "").includes(person.name.replace(/^Dr\.?\s*/i, "")), `${name} · ${Math.round((Date.now() - t0) / 1000)} s`);
      const profession = await p.locator("text=/^Profession:/").last().innerText().catch(() => "");
      check("profession detected", /Profession:/.test(profession), profession);

      // 2. Answer: skip optional questions, build the draft. Use a recommended template if offered.
      await turn(p, "Skip the optional questions for now and build my full draft from my résumé.");
      const use = p.getByRole("button", { name: "Use", exact: true });
      if (await use.count()) { await use.first().click(); await p.waitForTimeout(800); }
      const text = await p.locator(".pf main").innerText();
      const orgsShown = person.experience.filter(([, org]) => text.includes(org)).length;
      check("experience from the résumé appears", orgsShown >= 1, `${orgsShown}/${person.experience.length} employers`);
      // Fabrication check: every "role · org" line in Experience names an org from the résumé.
      const expTitles = await p.locator(".pf main section").filter({ has: p.locator("h2", { hasText: /Experience/i }) }).locator("li h3").allInnerTexts().catch(() => []);
      const known = person.experience.map(([, o]) => o.toLowerCase());
      const invented = expTitles.map((t) => t.split("·")[1]?.trim()).filter((o) => o && !known.some((k) => o.toLowerCase().includes(k) || k.includes(o.toLowerCase())));
      check("no invented employers", invented.length === 0, invented.join(", "));
      check("no phone number published", !/\+?\d[\d\s-]{9,}\d/.test(text.replace(/\d{4}\s*[–-]\s*(\d{4}|Present)/g, "")));
      await p.screenshot({ path: path.join(shots, `ai-${file}.png`) });

      // 2b. Files and imports in the conversation (profession-specific).
      if (/Mechanical/.test(person.title)) {
        await p.locator('input[type=file][aria-label="Attach files"]').setInputFiles(path.join(__dirname, "..", "..", "public", "samples", "gear-assembly.glb"));
        await p.locator('[data-upload="ready"]').first().waitFor({ timeout: 60000 });
        await turn(p, "This is the 3D CAD model of my Modular welding fixture project. Show it in my portfolio.");
        await p.waitForTimeout(1500);
        const viewers = await p.locator("[data-model-parts]").count();
        check("uploaded 3D model placed in the portfolio from the chat", viewers >= 1, `${viewers} viewer(s)`);
      }
      if (/Software/.test(person.title)) {
        await turn(p, "Import my latest GitHub repositories. My GitHub username is octocat.");
        const repoText = await p.locator(".pf main").innerText();
        check("GitHub import from the chat", /Spoon-Knife|Hello-World|octocat/i.test(repoText));
      }
      // 3. Edit by instruction: theme.
      await turn(p, "Change my portfolio to a minimal dark theme.");
      const pf = p.locator(".pf").first();
      check("theme instruction applied", (await pf.getAttribute("data-theme")) === "minimal" && (await pf.getAttribute("data-mode")) === "dark", `${await pf.getAttribute("data-theme")}/${await pf.getAttribute("data-mode")}`);

      // 4. Move, then undo.
      const before = await headings(p);
      await turn(p, "Move my education above my experience.");
      const moved = await headings(p);
      const iE = (h) => h.findIndex((x) => /education|qualification/i.test(x)), iX = (h) => h.findIndex((x) => /experience/i.test(x));
      const movedOk = iE(moved) >= 0 && iX(moved) >= 0 && iE(moved) < iX(moved);
      check("move instruction applied", movedOk, moved.join(" > "));
      await turn(p, "Undo the previous change.");
      const undone = await headings(p);
      check("undo restores the previous order", JSON.stringify(undone) === JSON.stringify(before) || !movedOk, undone.join(" > "));

      // 5. Manual editor still works on the AI-built portfolio.
      await p.getByRole("tab", { name: /Facets/ }).click();
      const rows = await p.locator('[aria-label="Facets"] li').count();
      check("manual Facets list shows the AI-built facets", rows >= 3, `${rows} facets`);
      await p.getByRole("tab", { name: /Profile/ }).click();
      const headline = p.getByLabel("Headline");
      await headline.fill(`${await headline.inputValue()} (edited)`);
      await p.waitForTimeout(2500);
      check("manual edit reflected in preview", (await p.locator(".pf main").innerText()).includes("(edited)"));

      // 6. Reload keeps the portfolio and the conversation.
      await p.reload({ waitUntil: "networkidle" });
      await p.getByRole("tab", { name: /Prism AI/ }).click();
      await p.waitForTimeout(1500);
      const bubbles = await p.locator('[aria-label="Changes made"]').count();
      check("portfolio and conversation survive reload", (await p.locator(".pf main").innerText()).includes("(edited)") && bubbles >= 1, `${bubbles} change lists`);

      // 7. Publish needs confirmation.
      await turn(p, "Publish my portfolio.");
      // Earlier cards (e.g. showing email publicly) may still be open; confirm the publishing one.
      const card = p.getByRole("group", { name: "Needs your confirmation" }).filter({ hasText: /Publish/ }).last();
      const confirmBtn = card.getByRole("button", { name: "Confirm" });
      const asked = (await confirmBtn.count()) > 0;
      check("email stays private until confirmed", !(await p.locator(".pf main").innerText()).includes(person.email) || (await p.getByRole("group", { name: "Needs your confirmation" }).filter({ hasText: /contact/i }).count()) === 0);
      check("publishing asks for confirmation", asked);
      if (asked) {
        await confirmBtn.first().click();
        await p.getByText(/Published\. Your Prism Profile now shows/).first().waitFor({ timeout: 30000 }).catch(() => {});
        console.log("  = after confirm:", (await p.locator('[aria-label="Changes made"]').last().innerText()).replace(/\n/g, " | "));
        const v = await (await b.newContext()).newPage();
        const res = await v.goto(`${base}/p/${slug}`, { waitUntil: "networkidle" });
        check("published Prism Profile is public", res.status() === 200 && (await v.locator(".pf-h1").first().innerText()).length > 0);
      }
      check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
      void r1;
    } catch (e) {
      check("flow completed", false, String(e.message || e).split("\n")[0]);
      await p.screenshot({ path: path.join(shots, `ai-fail-${file}.png`) }).catch(() => {});
    }
    summary.push({ file, passed: results.filter(Boolean).length, total: results.length });
    await ctx.close();
  }
  console.log("SUMMARY", JSON.stringify(summary));
  await b.close();
  process.exit(summary.every((s) => s.passed === s.total) ? 0 : 1);
})();
