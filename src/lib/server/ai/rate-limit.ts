import "server-only";

/**
 * Per-user limits on Prism AI turns. Counters live in this server instance's memory, so with several
 * instances the real limit can be a small multiple of these numbers. Good enough to cap runaway cost.
 */
const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = 20;
const PER_DAY = 150;
const hits = new Map<string, number[]>();

export function checkRate(userId: string): { ok: true } | { ok: false; message: string } {
  const now = Date.now();
  const list = (hits.get(userId) ?? []).filter((t) => now - t < 24 * 3600 * 1000);
  if (list.filter((t) => now - t < WINDOW_MS).length >= PER_WINDOW) return { ok: false, message: "You've sent a lot of messages in the last few minutes. Wait a little and try again; manual editing still works." };
  if (list.length >= PER_DAY) return { ok: false, message: "You've reached today's Prism AI limit. Manual editing still works, and the limit resets tomorrow." };
  list.push(now);
  hits.set(userId, list);
  return { ok: true };
}
