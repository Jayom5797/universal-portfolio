import { generateText } from "ai";
import { z } from "zod";
import { parseDoc } from "@/lib/doc";
import { assertSameOrigin, handle, HttpError, json, readBody, requireUser } from "@/lib/server/api";
import { chooseDesign } from "@/lib/server/ai/design-plan";
import { model, regenerateModelId } from "@/lib/server/ai/provider";
import { acquireSlot, BUSY_MESSAGE, checkRate, deadline } from "@/lib/server/ai/rate-limit";
import type { Generate } from "@/lib/server/ai/regenerate";
import { createMeter, recordUsage } from "@/lib/server/ai/usage";
import { DETAILS_MAX } from "@/lib/ai/section-skills";
export const maxDuration = 60;
/** The reply is a few ids, so a slow provider is cut off early and the plan is made from the page itself. */
const CALL_MS = 20_000;
const body = z.object({ doc: z.unknown(), wishes: z.string().max(DETAILS_MAX) });
/**
 * Reads a wish about the look of a whole portfolio. Code reads it first; the model is asked once, and only when code
 * understood nothing. The reply is a choice from fixed menus and nothing else. The browser builds the plan from it with
 * the director, so the plan is one undo step, exactly like a choice made in the controls. Nothing is saved here.
 */
export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const user = await requireUser();
    const parsed = body.safeParse(await readBody(request, 400_000));
    if (!parsed.success) throw new HttpError(400, "That request could not be read.");
    const doc = parseDoc(parsed.data.doc);
    if (!doc.ok) throw new HttpError(400, `The portfolio is not valid: ${doc.error}`);
    const modelId = regenerateModelId();
    const meter = createMeter("design-plan", modelId);
    const aiOn = process.env.AI_SKILLS !== "off";
    // The rate limit counts model calls only, so choosing a direction in the controls and wishes that code can read are never limited.
    const generate: Generate | null = aiOn
      ? async (instructions, prompt, options) => {
          const rate = checkRate(user.id);
          if (!rate.ok) throw new HttpError(429, rate.message);
          const release = acquireSlot(user.id);
          if (!release) throw new HttpError(429, BUSY_MESSAGE);
          try {
            const { text } = await meter.track(instructions.length + prompt.length, () => generateText({
              // The deterministic plan is the fallback, so a failed call is not paid for twice.
              model: model(modelId), instructions, prompt, temperature: options?.temperature ?? 0.2, maxOutputTokens: 120, maxRetries: 0, abortSignal: deadline(request.signal, CALL_MS),
            }));
            return text;
          } finally {
            release();
          }
        }
      : null;
    const answer = await chooseDesign(doc.doc, parsed.data.wishes, generate);
    const usage = meter.finish({ intent: "design-plan", fallback: answer.source === "none" && answer.calls > 0 });
    recordUsage(usage);
    return json({ choice: answer.choice, source: answer.source, usage });
  });
}
