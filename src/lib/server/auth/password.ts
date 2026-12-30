import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// scrypt with N=2^15, r=8, p=1 uses about 32 MB and roughly 100 ms per hash, in line with OWASP's guidance.
const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_BYTES = 64;

function derive(password: string, salt: Buffer, n: number, r: number, p: number, keyBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // Unicode normalisation so the same typed password always hashes the same way.
    scrypt(password.normalize("NFKC"), salt, keyBytes, { N: n, r, p, maxmem: 256 * n * r }, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

/** Returns `scrypt$N$r$p$salt$hash`. A new random salt is used each time. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P, KEY_BYTES);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

// A hash of a random password that was thrown away, so nothing can match it. It is a constant, not computed on first
// use, so the first unknown-email sign-in takes as long as every later one.
const DUMMY_HASH = "scrypt$32768$8$1$u9+vV06Jh6ufi/7LMdMVKA==$mnJSUZIdFuN+tqfkMAe7NgXEKROMHsyDNnlrVaigZ3I3clmNzsHrBsUnNCc7W1eFljiXb0S4FmRHvM972kMFRg==";

/**
 * Checks a password against a stored hash in constant time. With no stored hash (unknown email) it still does
 * the same amount of work against a dummy hash and answers false, so timing does not reveal which emails exist.
 */
export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  const real = typeof stored === "string" && stored.startsWith("scrypt$");
  const hash = real ? (stored as string) : DUMMY_HASH;
  const parts = hash.split("$");
  if (parts.length !== 6) return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const powerOfTwo = Number.isInteger(n) && n >= 2 ** 14 && n <= 2 ** 16 && (n & (n - 1)) === 0;
  if (!powerOfTwo || !Number.isInteger(r) || r < 1 || r > 16 || !Number.isInteger(p) || p < 1 || p > 4) return false;
  const expected = Buffer.from(parts[5], "base64");
  if (expected.length < 16) return false;
  const actual = await derive(password, Buffer.from(parts[4], "base64"), n, r, p, expected.length);
  return timingSafeEqual(actual, expected) && real;
}
