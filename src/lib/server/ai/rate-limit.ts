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

/** Most AI requests one person may have running at once, across every AI route. A second tab or a retry loop cannot pile up paid calls. */
const MAX_IN_FLIGHT = 2;
const running = new Map<string, number>();
/** Takes one of the person's slots. Returns the function that gives it back (safe to call twice), or null when both are in use. */
export function acquireSlot(userId: string): (() => void) | null {
  const n = running.get(userId) ?? 0;
  if (n >= MAX_IN_FLIGHT) return null;
  running.set(userId, n + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (running.get(userId) ?? 1) - 1;
    if (left <= 0) running.delete(userId);
    else running.set(userId, left);
  };
}
export const BUSY_MESSAGE = "Prism AI is already working on two requests for you. Wait for one to finish and try again.";
/** The request's own abort signal plus a time limit, so a provider that hangs cannot hold a request, a slot or a paid connection open. */
export function deadline(signal: AbortSignal | undefined, ms: number): AbortSignal {
  const limit = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, limit]) : limit;
}
