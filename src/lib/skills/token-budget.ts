import { LIMITS, SKILL_ID } from "./schemas.mjs";

/**
 * Size limits for the instructions a request may carry, and a provider-independent way to record what a request cost.
 *
 * Two kinds of numbers must never be mixed up:
 *  - "estimated": characters divided by four. Good for comparing sizes, not a bill.
 *  - "provider": the counts the model provider reported for a real call. Only these show real consumption.
 * Nothing in this file has a field that can hold a prompt or portfolio content, so a measurement log cannot leak either.
 */

export const CHARS_PER_TOKEN = 4;

export function estimateTokens(chars: number): number {
  return Math.ceil(Math.max(0, chars) / CHARS_PER_TOKEN);
}

export interface SkillBudget {
  /** Most characters of instructions a single request may carry (main skill, loaded skills, menu). */
  maxInstructionChars: number;
  /** Most variants a menu may list. */
  maxMenuVariants: number;
}

export const DEFAULT_BUDGET: SkillBudget = { maxInstructionChars: LIMITS.requestInstructionChars, maxMenuVariants: LIMITS.menuVariants };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(n)));

/** The default budget with any valid overrides applied. Out-of-range values are pulled into range; non-numbers are ignored. */
export function resolveBudget(overrides: Partial<SkillBudget> = {}): SkillBudget {
  const chars = Number.isFinite(overrides.maxInstructionChars) ? clamp(overrides.maxInstructionChars as number, 200, 40_000) : DEFAULT_BUDGET.maxInstructionChars;
  const menu = Number.isFinite(overrides.maxMenuVariants) ? clamp(overrides.maxMenuVariants as number, 1, 24) : DEFAULT_BUDGET.maxMenuVariants;
  return { maxInstructionChars: chars, maxMenuVariants: menu };
}

/** Reads SKILLS_MAX_INSTRUCTION_CHARS and SKILLS_MAX_MENU_VARIANTS. Values that are not whole numbers are ignored. */
export function budgetFromEnv(env: Record<string, string | undefined>): Partial<SkillBudget> {
  const whole = (v: string | undefined) => (v && /^\d{1,6}$/.test(v.trim()) ? Number(v) : undefined);
  const out: Partial<SkillBudget> = {};
  const chars = whole(env.SKILLS_MAX_INSTRUCTION_CHARS);
  const menu = whole(env.SKILLS_MAX_MENU_VARIANTS);
  if (chars !== undefined) out.maxInstructionChars = chars;
  if (menu !== undefined) out.maxMenuVariants = menu;
  return out;
}

export type TokenSource = "provider" | "estimated";

export interface TokenUsage {
  source: TokenSource;
  input: number | null;
  output: number | null;
  total: number | null;
  /** Input tokens served from the provider's cache, when the provider says so. */
  cached: number | null;
}

export const OUTCOMES = ["ok", "failed", "cancelled"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const ERROR_CLASSES = ["throttled", "access", "timeout", "unavailable", "invalid-reply", "cancelled", "unknown"] as const;
export type ErrorClass = (typeof ERROR_CLASSES)[number];
/** One measured operation. There is deliberately no field for a prompt, a reply or any portfolio content. */
export interface UsageRecord {
  /** What was being done, such as "select-variant". */
  operation: string;
  /** How many model calls the operation made. */
  calls: number;
  latencyMs: number | null;
  /** Registered skill ids that were loaded, for example "section.hero". */
  loadedSkillIds: string[];
  tokens: TokenUsage;
  /** The model that answered, for example "us.amazon.nova-pro-v1:0". */
  model?: string;
  /** Characters of instructions and context sent in all the calls of the operation. A size, never the text. */
  contextChars?: number;
  /** True when the answer came from the app's own rules because the model or its reply could not be used. */
  fallback?: boolean;
  /** How the request was understood, such as "layout-only" or "edit-content". */
  intent?: string;
  /** Model calls that failed (timeout, throttling, refusal). They count in `calls` and add no tokens. */
  failedCalls?: number;
  /** "ok": no model call was needed or one succeeded. "failed": every model call failed (`fallback` then says the app answered with its own rules). "cancelled": the browser went away. */
  outcome?: Outcome;
  /** The kind of the last failure, from a fixed list. Never an error message. */
  errorClass?: ErrorClass;
}

/** Where records go. A real implementation can write to a log or a metrics service; the engine only calls record(). */
export interface UsageSink {
  record(r: UsageRecord): void;
}

export const noopSink: UsageSink = { record() {} };

const count = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

/**
 * Normalises the usage object a provider returned (the AI SDK reports inputTokens, outputTokens, totalTokens and, for
 * some providers, cached input tokens; older shapes say promptTokens and completionTokens). Missing numbers stay null:
 * a number is never made up.
 */
export function fromProviderUsage(usage: unknown): TokenUsage {
  const u = (usage && typeof usage === "object" ? usage : {}) as Record<string, unknown>;
  const details = (u.inputTokenDetails && typeof u.inputTokenDetails === "object" ? u.inputTokenDetails : {}) as Record<string, unknown>;
  const input = count(u.inputTokens) ?? count(u.promptTokens);
  const output = count(u.outputTokens) ?? count(u.completionTokens);
  const total = count(u.totalTokens) ?? (input !== null && output !== null ? input + output : null);
  const cached = count(u.cachedInputTokens) ?? count(details.cacheReadTokens) ?? count(u.cachedTokens);
  return { source: "provider", input, output, total, cached };
}

/** An estimate from character counts. Labelled "estimated" so it cannot be mistaken for provider usage. */
export function estimatedUsage(inputChars: number, outputChars = 0): TokenUsage {
  const input = estimateTokens(inputChars);
  const output = estimateTokens(outputChars);
  return { source: "estimated", input, output, total: input + output, cached: null };
}

/**
 * Keeps only the fields of a UsageRecord, each checked: the operation is a short lowercase word, skill ids match the id
 * pattern, numbers are whole and not negative. Anything else in the input, including any text, is dropped.
 * Returns null when the input is not a usable record.
 */
export function sanitizeRecord(input: unknown): UsageRecord | null {
  if (!input || typeof input !== "object") return null;
  const r = input as Record<string, unknown>;
  const t = (r.tokens && typeof r.tokens === "object" ? r.tokens : {}) as Record<string, unknown>;
  if (typeof r.operation !== "string" || !/^[a-z][a-z0-9-]{0,40}$/.test(r.operation)) return null;
  const calls = count(r.calls);
  if (calls === null) return null;
  const source: TokenSource = t.source === "provider" ? "provider" : "estimated";
  const ids = Array.isArray(r.loadedSkillIds) ? r.loadedSkillIds.filter((x): x is string => typeof x === "string" && SKILL_ID.test(x)).slice(0, 20) : [];
  const out: UsageRecord = {
    operation: r.operation,
    calls,
    latencyMs: count(r.latencyMs),
    loadedSkillIds: ids,
    tokens: { source, input: count(t.input), output: count(t.output), total: count(t.total), cached: count(t.cached) },
  };
  if (typeof r.model === "string" && /^[A-Za-z0-9._:-]{1,80}$/.test(r.model)) out.model = r.model;
  const chars = count(r.contextChars);
  if (chars !== null) out.contextChars = chars;
  if (typeof r.fallback === "boolean") out.fallback = r.fallback;
  if (typeof r.intent === "string" && /^[a-z][a-z0-9-]{0,40}$/.test(r.intent)) out.intent = r.intent;
  const failedCalls = count(r.failedCalls);
  if (failedCalls) out.failedCalls = failedCalls;
  if ((OUTCOMES as readonly unknown[]).includes(r.outcome)) out.outcome = r.outcome as Outcome;
  if ((ERROR_CLASSES as readonly unknown[]).includes(r.errorClass)) out.errorClass = r.errorClass as ErrorClass;
  return out;
}

/** A sink that keeps the most recent records in memory, for tests and for the benchmark script. */
export function createMemorySink(limit = 200): UsageSink & { records(): readonly UsageRecord[] } {
  const list: UsageRecord[] = [];
  return {
    record(r) {
      const clean = sanitizeRecord(r);
      if (!clean) return;
      list.push(clean);
      if (list.length > limit) list.shift();
    },
    records: () => list,
  };
}

export interface UsageSummary {
  operations: number;
  calls: number;
  /** Totals are kept apart by source, so estimates and provider counts are never added together. */
  bySource: Record<TokenSource, { records: number; input: number; output: number; total: number; cached: number }>;
  avgLatencyMs: number | null;
}

export function summarize(records: readonly UsageRecord[]): UsageSummary {
  const blank = () => ({ records: 0, input: 0, output: 0, total: 0, cached: 0 });
  const bySource = { provider: blank(), estimated: blank() };
  let calls = 0;
  let latency = 0;
  let latencyN = 0;
  for (const r of records) {
    calls += r.calls;
    if (r.latencyMs !== null) { latency += r.latencyMs; latencyN++; }
    const s = bySource[r.tokens.source];
    s.records++;
    s.input += r.tokens.input ?? 0;
    s.output += r.tokens.output ?? 0;
    s.total += r.tokens.total ?? 0;
    s.cached += r.tokens.cached ?? 0;
  }
  return { operations: records.length, calls, bySource, avgLatencyMs: latencyN ? Math.round(latency / latencyN) : null };
}
