import { generateText } from "ai";
import { z } from "zod";
import { parseDoc } from "@/lib/doc";
import { assertSameOrigin, handle, HttpError, json, readBody, requireUser } from "@/lib/server/api";
import { model, regenerateModelId } from "@/lib/server/ai/provider";
import { regenerateSection, type Generate } from "@/lib/server/ai/regenerate";
import { checkRate } from "@/lib/server/ai/rate-limit";
import { DETAILS_MAX, LENGTHS, TONES } from "@/lib/ai/section-skills";

export const maxDuration = 120;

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

    const parsed = body.safeParse(await readBody(request, 400_000));
    if (!parsed.success) throw new HttpError(400, "That request could not be read.");
    const doc = parseDoc(parsed.data.doc);
    if (!doc.ok) throw new HttpError(400, `The portfolio is not valid: ${doc.error}`);
    const block = doc.doc.blocks.find((b) => b.id === parsed.data.blockId);
    if (!block) throw new HttpError(404, "That section no longer exists.");

    const generate: Generate = async (instructions, prompt, options) => {
      try {
        const { text } = await generateText({
          model: model(regenerateModelId()),
          instructions,
          prompt,
          temperature: options?.temperature ?? 0.6,
          maxOutputTokens: 3000,
          maxRetries: 1,
          abortSignal: request.signal,
        });
        return text;
      } catch (e) {
        throw modelError(e, request.signal.aborted);
      }
    };

    const run = (onStatus?: (s: string) => void) => regenerateSection(doc.doc, block, generate, {
      details: parsed.data.details,
      tone: parsed.data.tone as "professional" | "friendly" | "concise" | undefined,
      length: parsed.data.length as "shorter" | "same" | "longer" | undefined,
      text: parsed.data.text,
      design: parsed.data.design,
      wishes: parsed.data.wishes,
      signal: request.signal,
      onStatus,
    });
    const answer = (result: Awaited<ReturnType<typeof run>> & { ok: true }) => ({ patches: result.patches, kept: result.kept, summary: result.summary, message: result.message ?? null, mode: result.mode, model: regenerateModelId() });

    if (!parsed.data.stream) {
      const result = await run();
      if (!result.ok) throw new HttpError(result.status, result.error);
      return json(answer(result));
    }

    // Streamed: one JSON object per line. {"status"} lines report progress; the last line is {"done"} or {"error"}.
    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (o: unknown) => { try { controller.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* the browser went away */ } };
        try {
          const result = await run((status) => send({ status }));
          if (!result.ok) send({ error: result.error, code: result.status });
          else send({ done: answer(result) });
        } catch (e) {
          if (e instanceof HttpError) send({ error: e.message, code: e.status });
          else { console.error("Regenerate failed", e); send({ error: "Something went wrong on our side. Your section is unchanged.", code: 500 }); }
        }
        try { controller.close(); } catch { /* already closed */ }
      },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
  });
}
