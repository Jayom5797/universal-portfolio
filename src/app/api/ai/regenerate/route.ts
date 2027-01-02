import { generateText } from "ai";
import { z } from "zod";
import { parseDoc } from "@/lib/doc";
import { assertSameOrigin, handle, HttpError, json, readBody, requireUser } from "@/lib/server/api";
import { model, regenerateModelId } from "@/lib/server/ai/provider";
import { regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { acquireSlot, BUSY_MESSAGE, checkRate, deadline } from "@/lib/server/ai/rate-limit";
import { createMeter, recordUsage } from "@/lib/server/ai/usage";
import { DETAILS_MAX, LENGTHS, TONES } from "@/lib/ai/section-skills";

export const maxDuration = 120;
/** How long one model call may run. A text rewrite of a long section may make several calls, each with its own limit. */
const CALL_MS = 60_000;

const body = z.object({
  doc: z.unknown(),
  blockId: z.string().min(1).max(64),
  // What the person typed in the details box, and the style they chose. All optional.
  details: z.string().max(DETAILS_MAX).optional(),
  tone: z.enum(TONES as [string, ...string[]]).optional(),
  length: z.enum(LENGTHS as [string, ...string[]]).optional(),
  // Which parts to work on. Text defaults on, design off, so older callers behave as before.
  text: z.boolean().optional(),
  design: z.boolean().optional(),
  wishes: z.string().max(DETAILS_MAX).optional(),
  // Answer as a stream of progress lines instead of one JSON body.
  stream: z.boolean().optional(),
});

/** Turns an error from Bedrock into a sentence for the person, and keeps the details in the server log. */
function modelError(e: unknown, aborted: boolean): HttpError {
  if (aborted) return new HttpError(400, "Cancelled.");
  const err = e as { name?: string; message?: string; statusCode?: number; responseBody?: string } | null;
  const detail = `${err?.name ?? ""} ${err?.message ?? ""} ${err?.responseBody ?? ""}`;
  console.error("Regenerate: the model call failed", detail.slice(0, 400));
  if (err?.statusCode === 403 || /AccessDenied|not authorized|credentials/i.test(detail)) {
    return new HttpError(503, "Prism AI cannot use Amazon Nova Pro with this AWS account yet. Ask the site owner to allow Bedrock access.");
  }
  if (err?.statusCode === 429 || /Throttl|TooManyRequests/i.test(detail)) return new HttpError(429, "Prism AI is busy right now. Try again in a few seconds.");
  return new HttpError(502, "Prism AI could not answer right now. Your section is unchanged. Try again in a moment.");
}

/**
 * Rewrites the wording of one section with Amazon Nova Pro. The route changes nothing: it returns patches, and the
 * browser applies them to the open document, so the result is one undo step and autosaves like any other edit.
 */
export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const rate = checkRate(user.id);
    if (!rate.ok) throw new HttpError(429, rate.message);

    const release = acquireSlot(user.id);
    if (!release) throw new HttpError(429, BUSY_MESSAGE);
    let handedOver = false;
    try {
    const parsed = body.safeParse(await readBody(request, 400_000));
    if (!parsed.success) throw new HttpError(400, "That request could not be read.");
    const doc = parseDoc(parsed.data.doc);
    if (!doc.ok) throw new HttpError(400, `The portfolio is not valid: ${doc.error}`);
    const block = doc.doc.blocks.find((b) => b.id === parsed.data.blockId);
    if (!block) throw new HttpError(404, "That section no longer exists.");

    const modelId = regenerateModelId();
    // Each model call is measured with the provider's own usage report. Measuring never changes or stops the request.
    const meter = createMeter(parsed.data.design ? (parsed.data.text === false ? "design-regenerate" : "text-and-design") : "text-regenerate", modelId);
    const generate: Generate = async (instructions, prompt, options) => {
      try {
        const { text } = await meter.track(instructions.length + prompt.length, () => generateText({
          model: model(modelId),
          instructions,
          prompt,
          temperature: options?.temperature ?? 0.6,
          maxOutputTokens: 3000,
          // A design-only request has its own rules to fall back on, so a failed call is not paid for twice.
          maxRetries: parsed.data.design && parsed.data.text === false ? 0 : 1,
          abortSignal: deadline(request.signal, CALL_MS),
        }));
        return text;
      } catch (e) {
        throw modelError(e, request.signal.aborted);
      }
    };

    // A request that ends without an answer still leaves a record: how many calls were made, that they failed, and why (a kind, never a message).
    const recordFailure = () => { const r = meter.finish({ outcome: request.signal.aborted ? "cancelled" : "failed" }); if (r.calls > 0) recordUsage(r); };
    const run = async (onStatus?: (s: string) => void) => { try { const out = await runSection(onStatus); if (!out.ok) recordFailure(); return out; } catch (e) { recordFailure(); throw e; } };
    const runSection = (onStatus?: (s: string) => void) => regenerateSection(doc.doc, block, generate, {
      details: parsed.data.details,
      tone: parsed.data.tone as "professional" | "friendly" | "concise" | undefined,
      length: parsed.data.length as "shorter" | "same" | "longer" | undefined,
      text: parsed.data.text,
      design: parsed.data.design,
      wishes: parsed.data.wishes,
      signal: request.signal,
      // AI_SKILLS=off turns the layout skills off for design requests, which gives the behaviour from before layouts.
      skills: process.env.AI_SKILLS !== "off",
      onStatus,
    });
    const answer = (result: Awaited<ReturnType<typeof run>> & { ok: true }) => {
      // Counts and sizes only: no prompt, reply or portfolio text is in a usage record.
      const usage = meter.finish({ loadedSkillIds: result.metrics?.loadedSkillIds, fallback: result.metrics?.fallback, intent: result.metrics?.intent });
      recordUsage(usage);
      return { patches: result.patches, kept: result.kept, summary: result.summary, message: result.message ?? null, mode: result.mode, model: modelId, usage };
    };

    if (!parsed.data.stream) {
      const result = await run();
      if (!result.ok) throw new HttpError(result.status, result.error);
      return json(answer(result));
    }

    // Streamed: one JSON object per line. {"status"} lines report progress; the last line is {"done"} or {"error"}.
    const enc = new TextEncoder();
    // The stream now owns the slot: it gives it back when it ends or the browser goes away.
    handedOver = true;
    const stream = new ReadableStream<Uint8Array>({
      cancel() { release(); },
      async start(controller) {
        const send = (o: unknown) => { try { controller.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* the browser went away */ } };
        try {
          const result = await run((status) => send({ status }));
          if (!result.ok) send({ error: result.error, code: result.status });
          else send({ done: answer(result) });
        } catch (e) {
          if (e instanceof HttpError) send({ error: e.message, code: e.status });
          else { console.error("Regenerate failed", e); send({ error: "Something went wrong on our side. Your section is unchanged.", code: 500 }); }
        } finally {
          release();
        }
        try { controller.close(); } catch { /* already closed */ }
      },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
    } finally {
      if (!handedOver) release();
    }
  });
}
