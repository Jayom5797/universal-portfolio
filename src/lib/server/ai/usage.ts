import "server-only";
import { createMemorySink, estimatedUsage, fromProviderUsage, sanitizeRecord, type ErrorClass, type Outcome, type TokenUsage, type UsageRecord } from "@/lib/skills/token-budget";

/**
 * Measures what an AI request cost. The numbers come from the provider's own usage report for each model call; when a
 * call reports none, the record says "estimated" and is computed from the size of what was sent, so the two are never
 * mixed. A record holds no prompt, no reply and no portfolio content (see UsageRecord), and measuring can never throw
 * into the request it measures: every entry point swallows its own errors.
 */
export interface Meter {
  /** Runs one model call and notes its latency and the provider's usage. Errors from the call itself still propagate. */
  track<T extends { usage?: unknown }>(chars: number, run: () => Promise<T>): Promise<T>;
  /** Notes a call whose usage arrives later, such as a streamed reply. */
  note(chars: number, usage: unknown, latencyMs: number): void;
  /** Notes a call that failed. It counts as a call and adds latency; it adds no tokens, because none were reported. Pass the error so its kind is recorded (never its message). */
  fail(chars: number, latencyMs: number, error?: unknown): void;
  /** The record for the whole operation. Safe to call whether or not any call was made. */
  finish(extra?: { loadedSkillIds?: string[]; fallback?: boolean; intent?: string; model?: string; outcome?: Outcome; errorClass?: ErrorClass }): UsageRecord;
}
/**
 * The kind of a failure, from a fixed list, so a usage record says what went wrong without carrying an error message (which can
 * quote a request). Anything not recognised is "unknown".
 */
export function classifyError(e: unknown): ErrorClass {
  const err = (e && typeof e === "object" ? e : {}) as { name?: string; message?: string; statusCode?: number; status?: number; cause?: unknown };
  const text = `${err.name ?? ""} ${err.message ?? ""}`;
  const status = err.statusCode ?? err.status;
  if (err.name === "AbortError" && /cancel|abort/i.test(err.message ?? "") && !/time/i.test(text)) return "cancelled";
  if (/Timeout|timed out|TimeoutError/i.test(text)) return "timeout";
  if (status === 429 || /Throttl|TooManyRequests/i.test(text)) return "throttled";
  if (status === 403 || /AccessDenied|not authorized|credentials/i.test(text)) return "access";
  if (typeof status === "number" && status >= 500) return "unavailable";
  if (/empty answer|no answer|invalid|schema|parse/i.test(text)) return "invalid-reply";
  if (err.cause && err.cause !== e) return classifyError(err.cause);
  return "unknown";
}

/** The most recent records, for tests and for a server log reader. In memory only. */
const sink = createMemorySink(200);
export const recentUsage = () => sink.records();

export function createMeter(operation: string, model?: string): Meter {
  let calls = 0;
  let failed = 0;
  let lastError: ErrorClass | undefined;
  let latency = 0;
  let chars = 0;
  const reports: TokenUsage[] = [];
  const size = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
  const note = (c: number, usage: unknown, ms: number) => {
    try {
      calls++;
      chars += size(c);
      latency += size(ms);
      reports.push(fromProviderUsage(usage));
    } catch { /* measuring must not break the request */ }
  };
  const fail = (c: number, ms: number, error?: unknown) => {
    try {
      calls++;
      failed++;
      if (error !== undefined) lastError = classifyError(error);
      chars += size(c);
      latency += size(ms);
    } catch { /* measuring must not break the request */ }
  };
  return {
    note,
    fail,
    async track(c, run) {
      const started = Date.now();
      try {
        const result = await run();
        note(c, result?.usage, Date.now() - started);
        return result;
      } catch (e) {
        fail(c, Date.now() - started, e);
        throw e;
      }
    },
    finish(extra = {}) {
      let tokens: TokenUsage;
      try {
        // Provider numbers are used only when every call reported both counts. Otherwise the whole record is an estimate.
        const complete = reports.length > 0 && reports.length === calls - failed && reports.every((r) => r.input !== null && r.output !== null);
        if (complete) {
          const sum = (pick: (r: TokenUsage) => number | null) => reports.reduce((n, r) => n + (pick(r) ?? 0), 0);
          const cached = reports.some((r) => r.cached !== null) ? sum((r) => r.cached) : null;
          tokens = { source: "provider", input: sum((r) => r.input), output: sum((r) => r.output), total: sum((r) => r.total), cached };
        } else tokens = estimatedUsage(chars);
      } catch { tokens = estimatedUsage(chars); }
      const record = sanitizeRecord({ operation, calls, latencyMs: calls ? latency : null, loadedSkillIds: extra.loadedSkillIds ?? [], tokens, model: extra.model ?? model, contextChars: chars, fallback: extra.fallback ?? false, intent: extra.intent, failedCalls: failed, outcome: extra.outcome ?? (calls > 0 && failed === calls ? "failed" : "ok"), errorClass: extra.errorClass ?? (failed > 0 ? lastError : undefined) });
      return record ?? { operation: "unknown", calls, latencyMs: null, loadedSkillIds: [], tokens: estimatedUsage(chars) };
    },
  };
}

/** Logs one line and keeps the record in memory. Never throws. */
export function recordUsage(record: UsageRecord): void {
  try {
    const clean = sanitizeRecord(record);
    if (!clean) return;
    sink.record(clean);
    console.info("[ai-usage]", JSON.stringify(clean));
  } catch { /* measuring must not break the request */ }
}
