import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/server/auth/password";
import { displayName, normalizeEmail, passwordProblem } from "@/lib/server/auth/validate";
import { newToken, sha256Hex } from "@/lib/server/auth/token";
import { isSameOrigin } from "@/lib/server/auth/origin";
import { clientIp, emailBucket, ipBucket } from "@/lib/server/auth/rate-limit";
import { failedConditions, isConditionFailure } from "@/lib/server/db/client";
import { fitMessages } from "@/lib/server/data/conversations";
import { HttpError, requireId } from "@/lib/server/api";
import { validateSlug } from "@/lib/slug";
import type { ChatMessage } from "@/lib/ai/protocol";

describe("email and password rules", () => {
  it("normalises email addresses", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });
  it("rejects things that are not email addresses", () => {
    for (const bad of ["", "ada", "ada@", "@example.com", "ada@example", "a b@example.com", 42, null, undefined, "a@b.c".padEnd(300, "x")]) {
      expect(normalizeEmail(bad)).toBeNull();
    }
  });
  it("accepts 8 to 128 character passwords only", () => {
    expect(passwordProblem("1234567")).toMatch(/at least 8/);
    expect(passwordProblem("12345678")).toBeNull();
    expect(passwordProblem("x".repeat(128))).toBeNull();
    expect(passwordProblem("x".repeat(129))).toMatch(/too long/);
    expect(passwordProblem("")).toBeTruthy();
    expect(passwordProblem(undefined)).toBeTruthy();
  });
  it("falls back to the part of the email before the @ for the display name", () => {
    expect(displayName("", "ada@example.com")).toBe("ada");
    expect(displayName("  Ada   Lovelace ", "ada@example.com")).toBe("Ada Lovelace");
    expect(displayName("a\u0000b", "x@y.com")).toBe("a b");
    expect(displayName("x".repeat(200), "x@y.com")).toHaveLength(80);
  });
});

describe("password hashing", () => {
  it("verifies the right password and refuses a wrong one", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$32768$8$1$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("correct horse batterz", h)).toBe(false);
    expect(await verifyPassword("", h)).toBe(false);
  });
  it("salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same password"), hashPassword("same password")]);
    expect(a).not.toBe(b);
    expect(await verifyPassword("same password", a)).toBe(true);
    expect(await verifyPassword("same password", b)).toBe(true);
  });
  it("answers false for an unknown account, whatever the password", async () => {
    expect(await verifyPassword("anything", undefined)).toBe(false);
    expect(await verifyPassword("not-a-real-password", undefined)).toBe(false);
  });
  it("answers false for damaged or unsafe stored hashes instead of throwing", async () => {
    for (const bad of ["", "plain", "scrypt$1$2$3", "scrypt$99999999$8$1$AAAA$AAAA", "scrypt$32768$999$1$AAAA$AAAA", "scrypt$32768$8$1$AAAA$AA", "bcrypt$x$y$z$a$b"]) {
      expect(await verifyPassword("pw", bad)).toBe(false);
    }
  });
});

describe("session tokens", () => {
  it("makes long, unique, URL-safe tokens", () => {
    const a = newToken();
    const b = newToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });
  it("hashes with SHA-256", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("same-origin check", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it("accepts a matching Origin", () => {
    expect(isSameOrigin(h({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(true);
  });
  it("refuses another site, in either header", () => {
    expect(isSameOrigin(h({ origin: "https://evil.example", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(h({ "sec-fetch-site": "cross-site", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(h({ "sec-fetch-site": "same-site", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(h({ origin: "not a url", host: "localhost:3000" }))).toBe(false);
  });
  it("accepts same-origin fetches and requests with neither header", () => {
    expect(isSameOrigin(h({ "sec-fetch-site": "same-origin", host: "localhost:3000" }))).toBe(true);
    expect(isSameOrigin(h({ host: "localhost:3000" }))).toBe(true);
  });
  it("prefers the forwarded host behind a proxy", () => {
    expect(isSameOrigin(h({ origin: "https://app.example.com", host: "internal:3000", "x-forwarded-host": "app.example.com" }))).toBe(true);
  });
});

describe("rate-limit keys", () => {
  it("takes the first forwarded address and strips odd characters", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "a#b c" }))).toBe("a_b_c");
    expect(clientIp(new Headers())).toBe("local");
  });
  it("never puts the raw email in a key", () => {
    expect(emailBucket("ada@example.com")).not.toContain("ada");
    expect(ipBucket("in", "1.2.3.4")).toBe("in-ip#1.2.3.4");
  });
});

describe("DynamoDB error helpers", () => {
  it("finds the failed items of a cancelled transaction", () => {
    const e = { name: "TransactionCanceledException", CancellationReasons: [{ Code: "ConditionalCheckFailed" }, { Code: "None" }] };
    expect(failedConditions(e)).toEqual([0]);
    expect(isConditionFailure(e)).toBe(true);
  });
  it("recognises a single failed condition and ignores other errors", () => {
    expect(isConditionFailure({ name: "ConditionalCheckFailedException" })).toBe(true);
    expect(isConditionFailure({ name: "ThrottlingException" })).toBe(false);
    expect(isConditionFailure(null)).toBe(false);
  });
});

describe("conversation storage limits", () => {
  const msg = (i: number, size = 10): ChatMessage => ({ role: i % 2 ? "assistant" : "user", text: `${i}`.padEnd(size, "x") });
  it("keeps the newest 60 messages", () => {
    const kept = fitMessages(Array.from({ length: 80 }, (_, i) => msg(i)));
    expect(kept).toHaveLength(60);
    expect(kept[0].text.startsWith("20")).toBe(true);
  });
  it("drops the oldest messages until the rest fit", () => {
    const kept = fitMessages(Array.from({ length: 10 }, (_, i) => msg(i, 1000)), 4500);
    expect(kept.length).toBeLessThan(10);
    expect(kept.at(-1)?.text.startsWith("9")).toBe(true);
  });
  it("refuses a single message that can never fit", () => {
    expect(() => fitMessages([msg(1, 5000)], 1000)).toThrow(/too large/);
  });
});

describe("request helpers", () => {
  it("accepts only UUID portfolio ids", () => {
    expect(requireId("0F8FAD5B-D9CB-469F-A165-70867728950E")).toBe("0f8fad5b-d9cb-469f-a165-70867728950e");
    for (const bad of ["", "1", "../etc/passwd", "0f8fad5b-d9cb-469f-a165-70867728950e/x", "g8fad5b-d9cb-469f-a165-70867728950e"]) {
      expect(() => requireId(bad)).toThrow(HttpError);
    }
  });
  it("keeps the same slug rules the form uses", () => {
    expect(validateSlug("My-Name").ok).toBe(true);
    expect(validateSlug("api").ok).toBe(false);
    expect(validateSlug("-bad").ok).toBe(false);
  });
});
