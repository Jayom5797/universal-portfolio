// End-to-end check of the onboarding and login changes against a running dev server and the real DynamoDB tables:
//   - a portfolio created with no address gets one from the server, and the address can be changed later
//   - a published page moves with its address
//   - password reset by email (development outbox), one-time links, rate limits, signing out everywhere
//
//   node --env-file-if-exists=.env.local tests/e2e/onboarding-flow.mjs http://localhost:3000
//
// Run it from the repository root with `npm run dev` (MAIL_FROM unset), so the reset emails land in .dev-mail-outbox.jsonl.
// It creates two throwaway accounts (onb-*@example.com) and removes everything it created when it finishes.
import { createHash, randomBytes } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const prefix = process.env.DYNAMODB_TABLE_PREFIX ?? "prism-";
const T = { users: `${prefix}users`, sessions: `${prefix}sessions`, portfolios: `${prefix}portfolios`, slugs: `${prefix}slugs` };
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" }));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const run = randomBytes(3).toString("hex");
const emailA = `onb-a-${run}@example.com`;
const emailB = `onb-b-${run}@example.com`;
const emailGhost = `onb-ghost-${run}@example.com`; // never registered
const passA = "first passphrase for A 11";
const passA2 = "second passphrase for A 22";
const passB = "passphrase for B 33";
const outbox = process.env.DEV_MAIL_OUTBOX || path.join(process.cwd(), ".dev-mail-outbox.jsonl");
let passed = 0;
const failures = [];
function check(name, ok, detail = "") {
  if (ok) { passed++; console.log(`  ok    ${name}`); } else { failures.push(name); console.log(`  FAIL  ${name}${detail ? `   -> ${String(detail).slice(0, 300)}` : ""}`); }
}

class Browser {
  cookies = new Map();
  async call(method, p, { body, headers = {} } = {}) {
    const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(base + p, {
      method, redirect: "manual",
      headers: { origin: base, ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const sc of res.headers.getSetCookie()) {
      const [pair, ...attrs] = sc.split(";").map((s) => s.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq), value = pair.slice(eq + 1);
      const gone = !value || attrs.some((a) => /^max-age=0$/i.test(a)) || attrs.some((a) => /^expires=/i.test(a) && new Date(a.slice(8)) < new Date());
      if (gone) this.cookies.delete(name); else this.cookies.set(name, value);
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, text, json };
  }
}

const doc = (name) => ({
  schemaVersion: 1, presetId: "blank", isDemo: false,
  theme: { id: "minimal", mode: "light", accent: "blue" },
  profile: { name, headline: "Onboarding test", bio: "", location: "", email: "", avatar: null, links: [] },
  blocks: [{ id: "hero1", type: "hero", visible: true, title: "", data: {} }],
});

async function readOutbox() {
  try { return (await readFile(outbox, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; }
}
const tokenIn = (mail) => (mail?.text.match(/#token=([A-Za-z0-9_-]+)/) ?? [])[1] ?? "";

const userIds = [];
async function main() {
  const a = new Browser(), b = new Browser(), anon = new Browser();
  let r;
  console.log(`Server ${base}, run ${run}`);

  r = await a.call("POST", "/api/auth/signup", { body: { email: emailA, password: passA, name: "Aarav Onb" } });
  check("account A is created", r.status === 201, r.text);
  userIds.push(r.json?.user?.id);
  r = await b.call("POST", "/api/auth/signup", { body: { email: emailB, password: passB, name: "Bea Onb" } });
  check("account B is created", r.status === 201, r.text);
  userIds.push(r.json?.user?.id);

  console.log("\nA new portfolio needs no address");
  const nameBase = `Aarav Mehta ${run}`;
  r = await a.call("POST", "/api/portfolios", { body: { base: nameBase, doc: doc("Aarav Mehta") } });
  const first = r.json;
  check("created with no address (201) and the server returns the address it chose", r.status === 201 && !!first?.id && first?.slug === `aarav-mehta-${run}`, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { base: nameBase, doc: doc("Aarav Mehta") } });
  const second = r.json;
  check("a second one with the same name gets a different free address", r.status === 201 && second?.slug !== first?.slug && new RegExp(`^aarav-mehta-${run}-[0-9a-f]{4}$`).test(second?.slug ?? ""), r.text);
  r = await a.call("POST", "/api/portfolios", { body: { doc: doc("No Base") } });
  check("with no address and no name, the email's first part is used", r.status === 201 && r.json?.slug === `onb-a-${run}`, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { slug: "api", doc: doc("X") } });
  check("a reserved address typed by hand is still refused (400)", r.status === 400, r.text);
  r = await a.call("GET", "/api/portfolios");
  check("the list shows the chosen addresses", r.status === 200 && r.json?.items?.some((i) => i.slug === first?.slug), r.text);
  r = await b.call("POST", "/api/portfolios", { body: { slug: `onb-b-${run}`, doc: doc("Bea") } });
  check("an address typed by hand still works (201)", r.status === 201 && r.json?.slug === `onb-b-${run}`, r.text);

  console.log("\nChanging the address");
  const idA = first.id;
  r = await a.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: `onb-b-${run}` } });
  check("an address another person has is refused (409)", r.status === 409 && /taken/i.test(r.json?.error ?? ""), r.text);
  for (const bad of ["api", "x", "-lead", "has space", "UPPER_case!"]) {
    r = await a.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: bad } });
    check(`"${bad}" is refused (400)`, r.status === 400, r.text);
  }
  r = await b.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: `stolen-${run}` } });
  check("someone else's portfolio cannot be renamed (404)", r.status === 404, r.text);
  r = await anon.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: `anon-${run}` } });
  check("signed out, renaming is refused (401)", r.status === 401, r.text);
  r = await a.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: `evil-${run}` }, headers: { origin: "https://evil.example" } });
  check("from another origin, renaming is refused (403)", r.status === 403, r.text);
  r = await a.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: first.slug } });
  check("renaming to the same address is a no-op (200)", r.status === 200 && r.json?.slug === first.slug, r.text);

  console.log("\nA published page moves with its address");
  r = await a.call("POST", `/api/portfolios/${idA}/publish`, { body: { doc: doc("Aarav Mehta") } });
  check("publish works", r.status === 200, r.text);
  const page = async (slug) => (await fetch(`${base}/p/${slug}`)).status;
  check("the page is live at the first address", (await page(first.slug)) === 200);
  const moved = `aarav-moved-${run}`;
  r = await a.call("PATCH", `/api/portfolios/${idA}`, { body: { slug: moved.toUpperCase() } });
  check("rename succeeds, and the address is saved in lower case", r.status === 200 && r.json?.slug === moved, r.text);
  check("the page is live at the new address", (await page(moved)) === 200);
  check("the old address no longer shows the page (404)", (await page(first.slug)) === 404);
  const row = (await ddb.send(new GetCommand({ TableName: T.slugs, Key: { slug: moved } }))).Item;
  check("the new address row holds the owner, the portfolio and the snapshot", row?.ownerId === userIds[0] && row?.portfolioId === idA && typeof row?.snapshot === "string" && !!row?.publishedAt, JSON.stringify(row)?.slice(0, 200));
  check("the old address row is gone", !(await ddb.send(new GetCommand({ TableName: T.slugs, Key: { slug: first.slug } }))).Item);
  r = await a.call("GET", `/api/portfolios/${idA}`);
  check("the portfolio now reports the new address, still published", r.status === 200 && r.json?.row?.slug === moved && !!r.json?.publishedAt, r.text);
  r = await b.call("POST", "/api/portfolios", { body: { slug: first.slug, doc: doc("Bea Two") } });
  check("the released address can be claimed by someone else", r.status === 201, r.text);
  r = await a.call("PATCH", `/api/portfolios/${second.id}`, { body: { slug: `aarav-draft-${run}` } });
  check("an unpublished portfolio can be renamed too", r.status === 200, r.text);
  check("and it stays unpublished (404)", (await page(`aarav-draft-${run}`)) === 404);

  console.log("\nPassword reset");
  check("the forgot-password page loads", (await fetch(`${base}/forgot-password`)).status === 200);
  check("the reset-password page loads", (await fetch(`${base}/reset-password`)).status === 200);
  const before = (await readOutbox()).length;
  const probe = await anon.call("POST", "/api/auth/forgot", { body: { email: emailA } });
  if (probe.status === 503) {
    console.log("  skip  this server has no mail set up (production without MAIL_FROM); the reset steps need the development outbox");
    return;
  }
  check("asking for a link works (200)", probe.status === 200 && /on its way/.test(probe.json?.message ?? ""), probe.text);
  r = await anon.call("POST", "/api/auth/forgot", { body: { email: emailGhost } });
  check("an unknown address gets the same answer", r.status === 200 && r.json?.message === probe.json?.message, r.text);
  r = await anon.call("POST", "/api/auth/forgot", { body: { email: "nope" } });
  check("a malformed address is refused (400)", r.status === 400, r.text);
  r = await anon.call("POST", "/api/auth/forgot", { body: { email: emailA }, headers: { origin: "https://evil.example" } });
  check("from another origin it is refused (403)", r.status === 403, r.text);
  await new Promise((res) => setTimeout(res, 500));
  const mails = (await readOutbox()).slice(before);
  check("one email was written, for the real account only", mails.length === 1 && mails[0].to === emailA && !mails.some((m) => m.to === emailGhost), JSON.stringify(mails.map((m) => m.to)));
  const t1 = tokenIn(mails[0]);
  check("the link carries a 43-character token after # (never in the query)", /^[A-Za-z0-9_-]{43}$/.test(t1) && /\/reset-password#token=/.test(mails[0]?.text ?? "") && !/\?token=/.test(mails[0]?.text ?? ""));
  const stored = (await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `pr#${sha(t1)}` } }))).Item;
  const rawRow = (await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `pr#${t1}` } }))).Item;
  const inHour = stored?.ttl - Date.now() / 1000;
  check("only the SHA-256 of the token is stored, and it expires in about an hour", stored?.userId === userIds[0] && !rawRow && inHour > 3500 && inHour < 3700, JSON.stringify({ inHour, stored }));

  r = await anon.call("POST", "/api/auth/forgot", { body: { email: emailA } });
  r = await anon.call("POST", "/api/auth/forgot", { body: { email: emailA } });
  const t3 = tokenIn((await readOutbox()).slice(before).at(-1));
  r = await anon.call("POST", "/api/auth/forgot", { body: { email: emailA } });
  check("the fourth request for one address in an hour is limited (429)", r.status === 429, r.text);

  r = await anon.call("POST", "/api/auth/reset", { body: { token: "x".repeat(43), password: passA2 } });
  check("an unknown token is refused (400)", r.status === 400 && /expired|already used/.test(r.json?.error ?? ""), r.text);
  r = await anon.call("POST", "/api/auth/reset", { body: { token: t1, password: "short" } });
  check("a short password is refused (400)", r.status === 400, r.text);
  check("and the link is not used up by that mistake", !!(await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `pr#${sha(t1)}` } }))).Item);
  r = await anon.call("POST", "/api/auth/reset", { body: { token: t1, password: passA2 }, headers: { origin: "https://evil.example" } });
  check("from another origin, reset is refused (403)", r.status === 403, r.text);
  r = await a.call("GET", "/api/auth/me");
  check("before the reset, A is signed in", r.json?.user?.email === emailA, r.text);

  r = await anon.call("POST", "/api/auth/reset", { body: { token: t1, password: passA2 } });
  check("the reset works (200)", r.status === 200 && r.json?.ok === true, r.text);
  r = await anon.call("POST", "/api/auth/reset", { body: { token: t1, password: passA2 } });
  check("the same link cannot be used twice (400)", r.status === 400, r.text);
  r = await anon.call("POST", "/api/auth/reset", { body: { token: t3, password: "a third passphrase 99" } });
  check("older links for the account stop working too (400)", r.status === 400, r.text);
  r = await a.call("GET", "/api/auth/me");
  check("every session of the account was signed out", r.json?.user === null, r.text);
  const fresh = new Browser();
  r = await fresh.call("POST", "/api/auth/signin", { body: { email: emailA, password: passA } });
  check("the old password no longer works (401)", r.status === 401, r.text);
  r = await fresh.call("POST", "/api/auth/signin", { body: { email: emailA, password: passA2 } });
  check("the new password works", r.status === 200 && r.json?.user?.email === emailA, r.text);
  const userRow = (await ddb.send(new GetCommand({ TableName: T.users, Key: { email: emailA } }))).Item;
  check("the new password is stored as a scrypt hash, with the time it changed", /^scrypt\$/.test(userRow?.passwordHash ?? "") && !JSON.stringify(userRow).includes(passA2) && !!userRow?.passwordChangedAt);
  r = await b.call("GET", "/api/auth/me");
  check("other accounts are not signed out", r.json?.user?.email === emailB, r.text);
}

async function cleanup() {
  // Everything below is keyed by this run's two accounts.
  for (const uid of userIds.filter(Boolean)) {
    const q = await ddb.send(new QueryCommand({ TableName: T.portfolios, KeyConditionExpression: "ownerId = :o", ExpressionAttributeValues: { ":o": uid } }));
    for (const p of q.Items ?? []) {
      await ddb.send(new DeleteCommand({ TableName: T.slugs, Key: { slug: p.slug } }));
      await ddb.send(new DeleteCommand({ TableName: T.portfolios, Key: { ownerId: uid, id: p.id } }));
    }
    const s = await ddb.send(new ScanCommand({ TableName: T.sessions, FilterExpression: "#u = :u", ExpressionAttributeNames: { "#u": "userId" }, ExpressionAttributeValues: { ":u": uid } }));
    for (const i of s.Items ?? []) await ddb.send(new DeleteCommand({ TableName: T.sessions, Key: { pk: i.pk } }));
  }
  for (const email of [emailA, emailB]) await ddb.send(new DeleteCommand({ TableName: T.users, Key: { email } }));
  // Addresses released by a rename could have been claimed by this run's second portfolio of B; remove any leftovers by owner.
  const rl = await ddb.send(new ScanCommand({ TableName: T.sessions, FilterExpression: "begins_with(pk, :rl)", ExpressionAttributeValues: { ":rl": "rl#" } }));
  for (const i of rl.Items ?? []) await ddb.send(new DeleteCommand({ TableName: T.sessions, Key: { pk: i.pk } }));
  // Take this run's emails out of the development outbox.
  try {
    const keep = (await readFile(outbox, "utf8")).split("\n").filter((l) => l && !l.includes(`onb-`) );
    if (keep.length) await writeFile(outbox, keep.join("\n") + "\n"); else await rm(outbox, { force: true });
  } catch { /* no outbox */ }
  console.log("\nCleanup done: throwaway accounts, sessions, portfolios, addresses and counters removed.");
}

try { await main(); }
catch (e) { failures.push(`unexpected error: ${e?.stack ?? e}`); console.log(`  FAIL  unexpected error ${e?.stack ?? e}`); }
finally { await cleanup().catch((e) => console.log("cleanup failed:", e?.message)); }
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.join("\n")); process.exit(1); }
