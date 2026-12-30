// End-to-end check of accounts, sessions and portfolios against a running server and the real DynamoDB tables.
//
//   node --env-file-if-exists=.env.local tests/e2e/dynamodb-flow.mjs http://localhost:3000
//
// AWS_PROFILE and AWS_REGION come from .env.local, the same file the dev server reads.
//
// It creates two throwaway accounts (e2e-*@example.com) and removes everything it created when it finishes.
// It only touches rows whose keys come from those accounts. Needs the server started with AWS credentials (see .env.local).
import { createHash, randomBytes } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const prefix = process.env.DYNAMODB_TABLE_PREFIX ?? "prism-";
const T = { users: `${prefix}users`, sessions: `${prefix}sessions`, portfolios: `${prefix}portfolios`, slugs: `${prefix}slugs`, conv: `${prefix}ai-conversations` };
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" }));
const sha = (s) => createHash("sha256").update(s).digest("hex");

const run = randomBytes(4).toString("hex");
const emailA = `e2e-a-${run}@example.com`;
const emailB = `e2e-b-${run}@example.com`;
const emailC = `e2e-c-${run}@example.com`; // never registered, used for the rate-limit check
const passA = "correct horse battery A1";
const passB = "another strong passphrase B2";
const slug = `e2e-${run}`;

let passed = 0;
let failed = 0;
function check(name, ok, detail = "") {
  if (ok) { passed++; console.log(`  ok    ${name}`); } else { failed++; console.log(`  FAIL  ${name}${detail ? `   -> ${String(detail).slice(0, 300)}` : ""}`); }
}

class Browser {
  cookies = new Map();
  async call(method, path, { body, raw, headers = {} } = {}) {
    const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(base + path, {
      method,
      redirect: "manual",
      headers: { origin: base, ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const setCookies = res.headers.getSetCookie();
    for (const sc of setCookies) {
      const [pair, ...attrs] = sc.split(";").map((s) => s.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const gone = !value || attrs.some((a) => /^max-age=0$/i.test(a)) || attrs.some((a) => /^expires=/i.test(a) && new Date(a.slice(8)) < new Date());
      if (gone) this.cookies.delete(name); else this.cookies.set(name, value);
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, headers: res.headers, setCookies, text, json };
  }
}

const doc = (name) => ({
  schemaVersion: 1, presetId: "blank", isDemo: false,
  theme: { id: "minimal", mode: "light", accent: "blue" },
  profile: { name, headline: "E2E test", bio: "", location: "", email: "", avatar: null, links: [] },
  blocks: [],
});

const ids = { A: null, B: null };
const tokens = [];

async function main() {
  const a = new Browser();
  const b = new Browser();
  const anon = new Browser();
  let r;

  console.log(`Server ${base}, tables ${prefix}*, run ${run}`);
  console.log("\nAccounts");
  r = await anon.call("GET", "/api/auth/me");
  check("without a cookie, /me answers user null", r.status === 200 && r.json?.user === null, r.text);
  r = await anon.call("GET", "/api/portfolios");
  check("without a cookie, the portfolio list is 401", r.status === 401, r.text);
  r = await anon.call("POST", "/api/auth/signup", { body: { email: "nope", password: passA, name: "x" } });
  check("sign-up rejects a bad email (400)", r.status === 400, r.text);
  r = await anon.call("POST", "/api/auth/signup", { body: { email: emailA, password: "short", name: "x" } });
  check("sign-up rejects a short password (400)", r.status === 400, r.text);
  r = await anon.call("POST", "/api/auth/signup", { body: { email: emailA, password: passA, name: "x" }, headers: { origin: "https://evil.example" } });
  check("sign-up from another origin is refused (403)", r.status === 403, r.text);
  r = await anon.call("POST", "/api/auth/signup", { raw: "{not json", headers: { "content-type": "application/json" } });
  check("sign-up with a broken body is 400", r.status === 400, r.text);

  r = await a.call("POST", "/api/auth/signup", { body: { email: emailA, password: passA, name: "Ada E2E" } });
  check("sign-up creates the account (201)", r.status === 201 && r.json?.user?.email === emailA, r.text);
  ids.A = r.json?.user?.id;
  const sc = r.setCookies.find((c) => c.startsWith("prism_session=")) ?? "";
  check("session cookie is HttpOnly, SameSite=Lax, Path=/", /HttpOnly/i.test(sc) && /SameSite=lax/i.test(sc) && /Path=\//i.test(sc), sc);
  const tokenA = a.cookies.get("prism_session") ?? "";
  tokens.push(tokenA);
  check("session token is 43 URL-safe characters", /^[A-Za-z0-9_-]{43}$/.test(tokenA), tokenA.length);

  const userRow = (await ddb.send(new GetCommand({ TableName: T.users, Key: { email: emailA } }))).Item;
  check("the account is stored in DynamoDB under the lowercase email", !!userRow && userRow.id === ids.A, JSON.stringify(userRow));
  check("the password is stored as a salted scrypt hash, never as text", /^scrypt\$32768\$8\$1\$/.test(userRow?.passwordHash ?? "") && !JSON.stringify(userRow).includes(passA));
  const sessRow = (await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `s#${sha(tokenA)}` } }))).Item;
  check("the session is stored under the SHA-256 of the token", sessRow?.userId === ids.A && typeof sessRow?.ttl === "number" && sessRow.ttl > Date.now() / 1000 + 29 * 86400);
  const rawRow = (await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `s#${tokenA}` } }))).Item;
  check("the raw token itself is not stored anywhere", !rawRow);

  r = await a.call("GET", "/api/auth/me");
  check("/me returns the signed-in user", r.json?.user?.email === emailA && r.json.user.id === ids.A && r.json.user.name === "Ada E2E", r.text);
  r = await anon.call("POST", "/api/auth/signup", { body: { email: emailA.toUpperCase(), password: passB, name: "dup" } });
  check("the same email in other letter case is a duplicate (409)", r.status === 409, r.text);

  r = await a.call("POST", "/api/auth/signout", { body: {} });
  check("sign-out succeeds (200)", r.status === 200, r.text);
  const replay = new Browser();
  replay.cookies.set("prism_session", tokenA);
  r = await replay.call("GET", "/api/auth/me");
  check("the old session token stops working after sign-out", r.json?.user === null, r.text);
  check("the session row is deleted from DynamoDB", !(await ddb.send(new GetCommand({ TableName: T.sessions, Key: { pk: `s#${sha(tokenA)}` } }))).Item);

  r = await anon.call("POST", "/api/auth/signin", { body: { email: emailA, password: "wrong password!!" } });
  const wrongMessage = r.json?.error;
  check("a wrong password is 401", r.status === 401, r.text);
  r = await anon.call("POST", "/api/auth/signin", { body: { email: `nobody-${run}@example.com`, password: "whatever123" } });
  check("an unknown email gets the same 401 and the same message", r.status === 401 && r.json?.error === wrongMessage, r.text);
  r = await a.call("POST", "/api/auth/signin", { body: { email: emailA.toUpperCase(), password: passA } });
  check("the right password signs in (200), email case ignored", r.status === 200 && a.cookies.has("prism_session"), r.text);
  const tokenA2 = a.cookies.get("prism_session");
  tokens.push(tokenA2);
  check("every sign-in gets a fresh token", tokenA2 !== tokenA);

  const attempts = [];
  for (let i = 0; i < 9; i++) attempts.push(await anon.call("POST", "/api/auth/signin", { body: { email: emailC, password: `guess number ${i}` } }));
  check("the first 8 wrong guesses for one email are plain 401s", attempts.slice(0, 8).every((x) => x.status === 401), attempts.map((x) => x.status).join(","));
  check("the 9th guess is blocked (429) with Retry-After", attempts[8].status === 429 && Number(attempts[8].headers.get("retry-after")) > 0, `${attempts[8].status} ${attempts[8].headers.get("retry-after")}`);

  console.log("\nPortfolios");
  r = await a.call("GET", "/api/portfolios/not-a-uuid");
  check("a malformed id is 404", r.status === 404, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { slug: "api", doc: doc("X") } });
  check("a reserved address is refused (400)", r.status === 400, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { slug: "-bad-", doc: doc("X") } });
  check("a badly formed address is refused (400)", r.status === 400, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { slug, doc: { nonsense: true } } });
  check("an invalid document is refused (400)", r.status === 400, r.text);
  r = await a.call("POST", "/api/portfolios", { body: { slug, doc: doc("Ada E2E") } });
  check("create succeeds (201)", r.status === 201 && /^[0-9a-f-]{36}$/.test(r.json?.id ?? ""), r.text);
  const id = r.json?.id;
  r = await a.call("POST", "/api/portfolios", { body: { slug, doc: doc("Dup") } });
  check("the same address twice is refused (409)", r.status === 409, r.text);
  r = await a.call("GET", "/api/portfolios");
  const row = r.json?.items?.find((p) => p.id === id);
  check("the list shows it as draft only", !!row && row.published_at === null && row.slug === slug && row.title === "Ada E2E", r.text);
  r = await a.call("GET", `/api/portfolios/${id}`);
  check("loading returns the draft", r.status === 200 && r.json?.doc?.profile?.name === "Ada E2E" && r.json?.publishedAt === null, r.text);
  r = await a.call("PUT", `/api/portfolios/${id}`, { body: { doc: doc("Ada Draft 2") } });
  check("saving the draft succeeds", r.status === 200 && !!r.json?.updatedAt, r.text);
  r = await a.call("PUT", `/api/portfolios/${id}`, { body: { doc: { bad: 1 } } });
  check("saving an invalid document is refused (400)", r.status === 400, r.text);
  r = await a.call("PUT", `/api/portfolios/${id}`, { raw: JSON.stringify({ doc: doc("x"), pad: "z".repeat(450_000) }), headers: { "content-type": "application/json" } });
  check("an oversize request is refused (413)", r.status === 413, r.text);
  r = await a.call("PUT", `/api/portfolios/${id}`, { body: { doc: doc("Forged") }, headers: { origin: "https://evil.example" } });
  check("a save from another origin is refused (403)", r.status === 403, r.text);

  console.log("\nPublishing");
  r = await anon.call("GET", `/p/${slug}`);
  check("before publishing the public page is 404", r.status === 404, `status ${r.status}`);
  r = await a.call("POST", `/api/portfolios/${id}/publish`, { body: { doc: doc("Ada Public 1") } });
  check("publish succeeds", r.status === 200 && !!r.json?.publishedAt, r.text);
  r = await anon.call("GET", `/p/${slug}`);
  check("the public page shows the snapshot to a visitor", r.status === 200 && r.text.includes("Ada Public 1"), `status ${r.status}`);
  r = await a.call("PUT", `/api/portfolios/${id}`, { body: { doc: doc("Ada Private 3") } });
  r = await anon.call("GET", `/p/${slug}`);
  check("editing the draft later does not change the public page", r.status === 200 && r.text.includes("Ada Public 1") && !r.text.includes("Ada Private 3"));
  r = await a.call("GET", `/api/portfolios/${id}`);
  check("the owner still sees the newer draft and a published time", r.json?.doc?.profile?.name === "Ada Private 3" && !!r.json?.publishedAt, r.text);
  r = await a.call("GET", "/api/portfolios");
  check("the list marks it published", r.json?.items?.find((p) => p.id === id)?.published_at != null, r.text);

  console.log("\nA second account cannot reach the first one's data");
  r = await b.call("POST", "/api/auth/signup", { body: { email: emailB, password: passB, name: "Bob E2E" } });
  check("second account is created (201)", r.status === 201, r.text);
  ids.B = r.json?.user?.id;
  tokens.push(b.cookies.get("prism_session") ?? "");
  const attacks = [
    ["read", "GET", `/api/portfolios/${id}`],
    ["save", "PUT", `/api/portfolios/${id}`, { doc: doc("Hacked") }],
    ["publish", "POST", `/api/portfolios/${id}/publish`, { doc: doc("Hacked") }],
    ["unpublish", "POST", `/api/portfolios/${id}/unpublish`, {}],
    ["read the conversation of", "GET", `/api/portfolios/${id}/conversation`],
    ["write the conversation of", "PUT", `/api/portfolios/${id}/conversation`, { messages: [{ role: "user", text: "hi" }] }],
    ["delete", "DELETE", `/api/portfolios/${id}`],
  ];
  for (const [label, method, path, body] of attacks) {
    r = await b.call(method, path, { body });
    check(`the other account cannot ${label} it (404)`, r.status === 404, `${r.status} ${r.text}`);
  }
  r = await b.call("GET", "/api/portfolios");
  check("the other account's own list is empty", r.json?.items?.length === 0, r.text);
  r = await b.call("POST", "/api/portfolios", { body: { slug, doc: doc("Squatter") } });
  check("the other account cannot take a published address (409)", r.status === 409, r.text);
  r = await anon.call("GET", `/p/${slug}`);
  check("the public page still shows the owner's snapshot", r.status === 200 && r.text.includes("Ada Public 1"));
  r = await a.call("GET", `/api/portfolios/${id}`);
  check("the owner's draft is untouched", r.json?.doc?.profile?.name === "Ada Private 3", r.text);

  console.log("\nUpload and Prism AI routes accept the new session (no S3 or Bedrock call is made)");
  const foreignKey = `u/${ids.B}/11111111-1111-1111-1111-111111111111.png`;
  r = await anon.call("POST", "/api/ai/turn", { body: {} });
  check("Prism AI without a session is 401", r.status === 401, r.text);
  r = await anon.call("POST", "/api/assets/presign", { body: { kind: "image", name: "a.png", size: 10 } });
  check("an upload request without a session is 401", r.status === 401, r.text);
  r = await a.call("POST", "/api/ai/turn", { body: {} });
  check("Prism AI with a session passes sign-in and rejects the empty request (400)", r.status === 400, `${r.status} ${r.text}`);
  r = await a.call("POST", "/api/assets/presign", { body: { kind: "nonsense" } });
  check("an invalid upload request with a session is 400", r.status === 400, r.text);
  r = await a.call("POST", "/api/assets/presign", { body: { kind: "image", name: "a.png", size: 10 }, headers: { origin: "https://evil.example" } });
  check("an upload request from another origin is refused (403)", r.status === 403, r.text);
  r = await a.call("POST", "/api/assets/presign", { body: { kind: "image", name: "a.png", size: 10 } });
  check("a valid upload request always answers in JSON, never an empty body", r.json !== null && (r.status === 200 || (r.status === 503 && typeof r.json.error === "string")), `${r.status} ${r.text.slice(0, 120)}`);
  r = await a.call("POST", "/api/assets/urls", { body: { keys: [foreignKey] } });
  check("asking for a link to another account's file returns nothing", r.status === 200 && Object.keys(r.json?.urls ?? {}).length === 0, r.text);
  r = await a.call("POST", "/api/assets/confirm", { body: { key: foreignKey, kind: "image", name: "a.png" } });
  check("confirming another account's file is refused (403)", r.status === 403, r.text);

  console.log("\nPrism AI conversation");
  r = await a.call("PUT", `/api/portfolios/${id}/conversation`, { body: { messages: [{ role: "user", text: "Hello" }, { role: "assistant", text: "Hi there" }, { role: "bogus", text: 1 }] } });
  check("saving a conversation works", r.status === 200, r.text);
  r = await a.call("GET", `/api/portfolios/${id}/conversation`);
  check("it keeps the 2 valid messages and drops the invalid one", r.json?.messages?.length === 2 && r.json.messages[1].text === "Hi there", r.text);

  console.log("\nUnpublish and delete");
  r = await a.call("POST", `/api/portfolios/${id}/unpublish`, { body: {} });
  check("unpublish succeeds", r.status === 200, r.text);
  r = await anon.call("GET", `/p/${slug}`);
  check("the public page is gone (404)", r.status === 404, `status ${r.status}`);
  r = await a.call("GET", "/api/portfolios");
  check("the list shows draft only again", r.json?.items?.find((p) => p.id === id)?.published_at === null, r.text);
  r = await b.call("POST", "/api/portfolios", { body: { slug, doc: doc("Squatter") } });
  check("the address stays reserved for its owner while unpublished (409)", r.status === 409, r.text);
  r = await a.call("DELETE", `/api/portfolios/${id}`);
  check("delete succeeds", r.status === 200, r.text);
  r = await a.call("GET", `/api/portfolios/${id}`);
  check("a deleted portfolio is 404", r.status === 404, r.text);
  check("its conversation is deleted from DynamoDB", !(await ddb.send(new GetCommand({ TableName: T.conv, Key: { ownerId: ids.A, portfolioId: id } }))).Item);
  r = await b.call("POST", "/api/portfolios", { body: { slug, doc: doc("Bob Takes It") } });
  check("the address is free again after delete (201)", r.status === 201, r.text);
}

async function cleanup() {
  const now = Math.floor(Date.now() / 1000);
  const del = (TableName, Key) => ddb.send(new DeleteCommand({ TableName, Key })).catch((e) => console.log(`  cleanup problem: ${TableName} ${e.name}`));
  // Portfolios and addresses left behind by the two throwaway accounts.
  for (const owner of Object.values(ids).filter(Boolean)) {
    const q = await ddb.send(new QueryCommand({ TableName: T.portfolios, KeyConditionExpression: "ownerId = :o", ExpressionAttributeValues: { ":o": owner } }));
    for (const p of q.Items ?? []) {
      await del(T.slugs, { slug: p.slug });
      await del(T.conv, { ownerId: owner, portfolioId: p.id });
      await del(T.portfolios, { ownerId: owner, id: p.id });
    }
  }
  await del(T.slugs, { slug });
  for (const email of [emailA, emailB]) await del(T.users, { email });
  for (const t of tokens.filter(Boolean)) await del(T.sessions, { pk: `s#${sha(t)}` });
  const left = await ddb.send(new ScanCommand({ TableName: T.sessions, FilterExpression: "contains(email, :r)", ExpressionAttributeValues: { ":r": run } }));
  for (const s of left.Items ?? []) await del(T.sessions, { pk: s.pk });
  // Rate-limit counters this run created, for the current and the previous window. Local traffic reaches the server as
  // "::1" (Next adds it) or "local" (no forwarded header), so both are removed.
  const ips = ["::1", "127.0.0.1", "local"];
  const mails = [emailA, emailB, emailC, `nobody-${run}@example.com`];
  for (const window of [900, 3600]) {
    for (const w of [now - (now % window), now - (now % window) - window]) {
      for (const m of mails) await del(T.sessions, { pk: `rl#in-email#${sha(m)}#${w}` });
      for (const ip of ips) { await del(T.sessions, { pk: `rl#in-ip#${ip}#${w}` }); await del(T.sessions, { pk: `rl#up-ip#${ip}#${w}` }); }
    }
  }
  console.log("\nCleanup done: throwaway accounts, sessions, portfolios, addresses and counters removed.");
}

try {
  await main();
} catch (e) {
  failed++;
  console.log(`\n  FAIL  the run stopped on an exception: ${e?.stack ?? e}`);
} finally {
  await cleanup().catch((e) => console.log(`  cleanup failed: ${e?.stack ?? e}`));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
