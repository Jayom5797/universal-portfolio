// Checks the S3 upload path end to end against a running dev server and the real bucket.
// Run: node --env-file-if-exists=.env.local tests\e2e\uploads-flow.mjs http://localhost:3000
// It creates one throwaway account, uploads files, and deletes the account, its rows and its objects at the end.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, QueryCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const email = `uploads-${Math.random().toString(16).slice(2, 10)}@example.com`;
const region = process.env.BUCKET_REGION ?? "us-east-1";
const bucket = process.env.BUCKET_NAME;
let pass = 0;
const fails = [];
const check = (name, ok, extra = "") => { if (ok) pass++; else fails.push(`${name} ${extra}`); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); };

let cookie = "";
async function api(path, body, init = {}) {
  const res = await fetch(BASE + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", origin: BASE, cookie, ...(init.headers ?? {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, json: await res.json().catch(() => null) };
}

// A real 1x1 PNG, and a minimal PDF.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

async function upload(kind, name, bytes, mimeOverride) {
  const p = await api("/api/assets/presign", { kind, name, size: bytes.length });
  if (p.status !== 200) return { stage: "presign", ...p };
  const form = new FormData();
  for (const [k, v] of Object.entries(p.json.fields)) form.append(k, k === "Content-Type" && mimeOverride ? mimeOverride : v);
  form.append("file", new Blob([bytes], { type: mimeOverride ?? p.json.mime }), name);
  const put = await fetch(p.json.url, { method: "POST", body: form });
  if (put.status >= 300) return { stage: "s3", status: put.status, text: (await put.text()).slice(0, 200) };
  const c = await api("/api/assets/confirm", { key: p.json.key, kind, name });
  return { stage: "confirm", key: p.json.key, ...c };
}

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-east-1" }));
const s3 = new S3Client({ region });
let userId = null;
try {
  check("bucket is configured", !!bucket, "BUCKET_NAME is not set");
  const su = await api("/api/auth/signup", { name: "Upload Tester", email, password: "upload check passphrase 33" });
  check("sign-up", su.status === 200 || su.status === 201, String(su.status));
  userId = (await ddb.send(new GetCommand({ TableName: "prism-users", Key: { email } }))).Item?.id ?? null;

  const png = await upload("image", "dot.png", PNG);
  check("png: presign, upload to S3, confirm", png.stage === "confirm" && png.status === 200 && png.json?.ref?.mime === "image/png", JSON.stringify(png).slice(0, 300));
  const pdf = await upload("document", "paper.pdf", PDF);
  check("pdf: presign, upload to S3, confirm", pdf.stage === "confirm" && pdf.status === 200, JSON.stringify(pdf).slice(0, 300));

  if (png.key) {
    const u = await api("/api/assets/urls", { keys: [png.key, "u/someone-else/x.png"] });
    check("read URL only for own file", u.status === 200 && !!u.json?.urls?.[png.key] && Object.keys(u.json.urls).length === 1);
    const got = u.json?.urls?.[png.key] ? await fetch(u.json.urls[png.key]) : null;
    check("signed URL returns the file", got?.status === 200 && Buffer.from(await got.arrayBuffer()).equals(PNG));
    const anon = await fetch(`https://${bucket}.s3.${region}.amazonaws.com/${png.key}`);
    check("the file is private without a signed URL", anon.status === 403 || anon.status === 400, String(anon.status));
  }

  const fake = await upload("image", "fake.png", Buffer.from("this is not a png at all"));
  check("a file with the wrong content is refused and removed", fake.stage === "confirm" && fake.status === 400, JSON.stringify(fake).slice(0, 300));
  const wrongType = await upload("image", "dot2.png", PNG, "text/html");
  check("S3 refuses a content type that differs from the one signed", wrongType.stage === "s3", JSON.stringify(wrongType).slice(0, 200));
  const exe = await api("/api/assets/presign", { kind: "image", name: "run.exe", size: 100 });
  check("unsupported extension is refused", exe.status === 400);
  const big = await api("/api/assets/presign", { kind: "image", name: "big.png", size: 6 * 1024 * 1024 });
  check("oversize file is refused", big.status === 400);
  const notMine = await api("/api/assets/confirm", { key: "u/someone-else/11111111-1111-1111-1111-111111111111.png", kind: "image", name: "x.png" });
  check("confirming someone else's key is refused", notMine.status === 403);
  const out = await fetch(`${BASE}/api/assets/presign`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ kind: "image", name: "a.png", size: 10 }) });
  check("signed-out request is refused", out.status === 401);
} finally {
  // Clean everything this run made.
  if (userId && bucket) {
    const list = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: `u/${userId}/` }));
    if (list.Contents?.length) await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: list.Contents.map((o) => ({ Key: o.Key })) } }));
    const assets = await ddb.send(new QueryCommand({ TableName: "prism-assets", KeyConditionExpression: "ownerId = :o", ExpressionAttributeValues: { ":o": userId } }));
    for (const a of assets.Items ?? []) await ddb.send(new DeleteCommand({ TableName: "prism-assets", Key: { ownerId: userId, s3Key: a.s3Key } }));
    await ddb.send(new DeleteCommand({ TableName: "prism-users", Key: { email } }));
    const s = await ddb.send(new ScanCommand({ TableName: "prism-sessions", FilterExpression: "#e = :e OR begins_with(pk, :rl)", ExpressionAttributeNames: { "#e": "email" }, ExpressionAttributeValues: { ":e": email, ":rl": "rl#" } }));
    for (const i of s.Items ?? []) await ddb.send(new DeleteCommand({ TableName: "prism-sessions", Key: { pk: i.pk } }));
    const left = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: `u/${userId}/` }));
    console.log(`cleanup: objects left for the test user: ${left.KeyCount ?? 0}`);
  }
}
console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { console.log(fails.join("\n")); process.exit(1); }
