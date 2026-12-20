import { Output, jsonSchema, streamText } from "ai";
import { z } from "zod";
import { parseDoc } from "@/lib/doc";
import { avoidRepeat, normalizeTurn, questionOf, turnRequest, turnResult, type AiOp, type InvalidOp, type TurnEvent, type TurnResult } from "@/lib/ai/protocol";
import { designLayout, extractFacts, factSections, factsBrief, factsToOps } from "@/lib/server/ai/resume";
import { groundOps } from "@/lib/ai/grounding";
import { facetHandles } from "@/lib/ai/catalog";
import { getServerUser } from "@/lib/server/backend";
import { extractResume } from "@/lib/server/ai/extract";
import { model, modelChain } from "@/lib/server/ai/provider";
import { systemPrompt, turnMessages } from "@/lib/server/ai/prompt";
import { checkRate } from "@/lib/server/ai/rate-limit";

export const maxDuration = 120;

// The strict schema guides the model; validation is lenient so one bad field cannot discard a whole answer.
const turnJsonSchema = z.toJSONSchema(turnResult, { io: "input" }) as Parameters<typeof jsonSchema>[0];
const lenientTurn = jsonSchema<{ result: TurnResult; invalid: InvalidOp[] }>(turnJsonSchema, { validate: (v) => ({ success: true, value: normalizeTurn(v) }) });

const RESUME_MIMES = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);

function json(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

/**
 * One Prism AI turn. Streams JSON lines: progress, the reply as it is written, then the validated result.
 * The route never edits the portfolio; the browser applies the returned operations and validates each one.
 */
export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) return json(401, "Sign in to use Prism AI.");
  const rate = checkRate(user.id);
  if (!rate.ok) return json(429, rate.message);

  const body = turnRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return json(400, "That request could not be read.");
  const parsedDoc = parseDoc(body.data.doc);
  if (!parsedDoc.ok) return json(400, `The portfolio is not valid: ${parsedDoc.error}`);

  // Files may only be the user's own uploads or bundled samples.
  const own = `u/${user.id}/`;
  for (const a of body.data.attachments) {
    if (a.asset && !a.asset.key.startsWith(own) && !a.asset.key.startsWith("samples/")) return json(403, "One of the files is not yours.");
    if (a.kind === "resume" && (!a.asset || !a.asset.key.startsWith(own) || !RESUME_MIMES.has(a.asset.mime))) return json(400, "A résumé must be a PDF or DOCX file you uploaded.");
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: TurnEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        const attachments = [];
        const extractorOps: AiOp[] = [];
        const resumeTexts: string[] = [];
        let designed = false;
        const designAsks: { topic: string; question: string }[] = [];
        for (const a of body.data.attachments) {
          if (a.kind === "resume" && a.asset) {
            send({ type: "status", text: `Reading ${a.name}…` });
            const r = await extractResume(a.asset.key, a.asset.mime);
            if (!r.ok) { attachments.push({ ...a, extractError: r.reason }); send({ type: "status", text: r.reason }); continue; }
            resumeTexts.push(r.text);
            send({ type: "status", text: `Read ${r.text.length.toLocaleString("en")} characters${r.truncated ? " (long résumé, the first part is used)" : ""}. Finding your experience, education and skills…` });
            const facts = await extractFacts(r.text);
            if (facts) {
              send({ type: "status", text: "Designing sections for your work…" });
              const available = Object.keys(factSections(facts));
              const design = await designLayout(facts, available);
              if (design) { designed = true; designAsks.push(...design.asks); }
              const ops = factsToOps(parsedDoc.doc, facts, design);
              extractorOps.push(...ops);
              attachments.push({ ...a, brief: factsBrief(facts, ops) });
              send({ type: "status", text: `Found ${ops.length} things to add. Planning your Prism…` });
            } else attachments.push({ ...a, extracted: r.text });
          } else attachments.push(a);
        }
        // Résumés from earlier turns stay available: re-read from the user's own S3 upload (no model call).
        let earlierResume = "";
        if (!resumeTexts.length) {
          const earlier = body.data.messages.flatMap((m) => m.attachments ?? []).filter((a) => a.kind === "resume" && a.asset?.key.startsWith(own) && RESUME_MIMES.has(a.asset.mime)).slice(-1);
          for (const a of earlier) {
            const r = await extractResume(a.asset!.key, a.asset!.mime);
            if (r.ok) { resumeTexts.push(r.text); earlierResume = r.text.slice(0, 12_000); }
          }
        }
        const messages = turnMessages({ doc: parsedDoc.doc, messages: body.data.messages, attachments, published: body.data.published, selectedFacetId: body.data.selectedFacetId, earlierResume });

        const chain = modelChain();
        let lastError = "";
        for (const [i, id] of chain.entries()) {
          let sentReply = "";
          try {
            if (i > 0) send({ type: "status", text: "Switching to a backup model…" });
            const result = streamText({
              model: model(id),
              instructions: systemPrompt(),
              messages,
              output: Output.object({ schema: lenientTurn }),
              maxOutputTokens: 4000,
              temperature: 0.3,
              maxRetries: 1,
              abortSignal: request.signal,
            });
            for await (const partial of result.partialOutputStream) {
              const p = partial as unknown as { reply?: unknown; result?: { reply?: unknown } };
              const reply = typeof p?.reply === "string" ? p.reply : typeof p?.result?.reply === "string" ? p.result.reply : "";
              if (reply.length > sentReply.length && reply.startsWith(sentReply)) {
                send({ type: "reply", text: reply.slice(sentReply.length) });
                sentReply = reply;
              }
            }
            const out = (await result.output) as { result: TurnResult; invalid: InvalidOp[] };
            if (!out?.result) throw new Error("The model returned no answer.");
            const earlierQuestions = body.data.messages.filter((m) => m.role === "assistant").slice(-4).map((m) => questionOf(m.text)).filter(Boolean);
            out.result = avoidRepeat(out.result, earlierQuestions);
            // An empty answer (no reply text, no operations) is a failure: try the next model.
            if (!sentReply.trim() && !out.result.operations.length && out.result.reply === "Here is what happened with your request.") throw new Error("The model returned an empty answer.");
            // Drop model-written facts that appear nowhere in what the user shared or the portfolio.
            const grounding = [
              ...body.data.messages.filter((m) => m.role === "user").map((m) => m.text),
              JSON.stringify(parsedDoc.doc),
              ...resumeTexts,
              JSON.stringify(extractorOps),
            ].join("\n");
            // Translate facet handles ("education-1") back to real ids.
            const { toId } = facetHandles(parsedDoc.doc);
            const real = (h?: string) => (h && toId.get(h)) || h;
            out.result.operations = out.result.operations.map((o) => ({ ...o, facetId: o.op === "add_facet" ? o.facetId : real(o.facetId), afterFacetId: real(o.afterFacetId), beforeFacetId: real(o.beforeFacetId) }));
            const facetTypes = new Map(parsedDoc.doc.blocks.map((b) => [b.id, b.type] as [string, string]));
            const g = groundOps(out.result.operations, grounding, facetTypes);
            out.result.operations = g.kept;
            out.invalid = [...out.invalid, ...g.dropped];
            if (designed) {
              // The designed layout replaces template picking on this turn.
              out.result.templateSuggestions = [];
              const filledTypes = new Set(extractorOps.filter((o) => o.op === "add_facet" || o.op === "update_facet").map((o) => (o.op === "add_facet" ? o.facetType : facetTypes.get(o.facetId ?? "")) ?? ""));
              out.result.operations = out.result.operations.filter((o) => {
                if (o.op === "apply_template" || o.op === "set_theme") return false;
                if (o.op === "set_profile") return false;
                const t = o.op === "add_facet" ? o.facetType : facetTypes.get(o.facetId ?? "");
                return !(t && filledTypes.has(t));
              });
              out.result.missing = [...designAsks, ...out.result.missing].slice(0, 6);
            }
            // Extracted résumé facts are applied first; the model's own operations follow.
            send({ type: "final", result: { ...out.result, operations: [...extractorOps, ...out.result.operations].slice(0, 40) }, invalid: out.invalid, model: id });
            controller.close();
            return;
          } catch (e) {
            lastError = e instanceof Error ? e.message : String(e);
            console.error(`Prism AI model ${id} failed`, lastError.slice(0, 300));
            if (request.signal.aborted) break;
            if (sentReply) break; // Do not mix two models' answers in one reply.
          }
        }
        send({ type: "error", message: "Prism AI could not answer right now. Your portfolio is unchanged and manual editing still works. Try again in a moment.", retryable: true });
      } catch (e) {
        console.error("Prism AI turn failed", e);
        send({ type: "error", message: "Something went wrong in Prism AI. Your portfolio is unchanged.", retryable: true });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
