# Prism AI · Plan and architecture

Written 20 Dec 2026, 09:30 IST, before implementation. Phases 1 and 2 and the completeness part of phase 3 were built the same day; see the claims ledger.

Added during testing: a separate résumé fact extractor with deterministic mapping (the conversation model alone asked for facts it had already read), a grounding check against invented facts, duplicate-facet refusal, readable facet handles instead of UUIDs, and lenient per-operation validation. Status per item lives in [README_CLAIMS.md](README_CLAIMS.md).

## What already exists and is reused

| Existing piece | Reused for |
|---|---|
| Portfolio document + `parseDoc` (`src/lib/schema.ts`, `src/lib/doc.ts`) | The only portfolio format. Every AI change is a validated edit of this document |
| Facet registry with field lists (`src/blocks/definitions.ts`) | The model's catalog of facet types and their fields is generated from it, not written by hand |
| Presets and themes | Template recommendations name real preset and theme ids |
| Builder, renderer, live preview | Prism AI is a panel inside Prism Builder; the preview is the same renderer |
| S3 presigned uploads + signature checks | Every file attached in the chat goes through the same pipeline |
| Owner-only drafts (RLS), publish snapshot | Unchanged; AI edits save through the same draft path |
| GitHub import | Callable from the conversation |

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Model | Amazon Bedrock, Amazon Nova models only: chain `us.amazon.nova-2-lite-v1:0` → `us.amazon.nova-lite-v1:0`, overridable by `AI_MODEL_IDS` | Owner decision: first-party Amazon models only, no third-party models (Anthropic etc.). The server refuses any model id that is not an Amazon Nova id. Both models answered with valid structured output in tests (about 1 s) |
| SDK | Vercel AI SDK 7 with `@ai-sdk/amazon-bedrock`, structured output with Zod | Provider is swappable; the schema is validated on the server |
| Where edits run | The model returns a list of operations. The browser applies them one by one to the document, validates each with `parseDoc`, and shows a ✓ or ✗ per operation | The assistant can only report what actually happened. Results are sent back to the model on the next turn |
| Confirmation | Removing a facet, publishing, unpublishing and making contact details public need a Confirm click | Spec section 7 and 10 |
| Undo | Every AI change set is one undo step (stack of documents, also kept in the browser) | "Undo the previous change" works by voice and by button |
| Résumé text | Extracted on the server (PDF with unpdf, DOCX with mammoth), sent to the model once inside `<untrusted_document>` tags, never stored in the portfolio | Untrusted data, privacy |
| Sign-in | Prism AI needs an account | Inference costs money; ownership checks need a user |
| Limits | Per user: 20 turns per 10 min, 150 per day; 40,000 characters of résumé text; 4,000 output tokens per turn | Cost control. The counters are per server instance (in memory), so they are approximate |
| Conversation history | `ai_conversations` table, one row per portfolio, owner-only RLS | Persistent context across reloads and devices |

## Turn protocol

`POST /api/ai/turn` with the current document, the last messages, the results of the previous operations and this turn's attachments. The answer is a stream of JSON lines: `status` (progress), `reply` (text as it is generated), `final` (the validated turn: reply, profession, operations, quick replies, template suggestions, missing information).

Operations: `set_profile`, `set_theme`, `apply_template`, `add_facet`, `update_facet`, `move_facet`, `remove_facet`, `attach_asset`, `import_github`, `publish`, `unpublish`, `undo`.

## Phases

| Phase | Items |
|---|---|
| 1 | Two entry points (Build with Prism AI / Build Manually), résumé upload and extraction, conversation from scratch, profession detection, follow-up questions from what is missing, template recommendation cards, generated draft in the live preview, switch to manual editing |
| 2 | Files in the chat (images, models, PDFs, certificates, CSV/JSON data), natural-language editing, persistent history, undo, GitHub import from the chat |
| 3 | Completeness score with suggestions, audience-specific rewrites ("for recruiters"), multidisciplinary recommendations |

## Not in scope

LinkedIn import (no permitted API), XLSX parsing, scanned (image-only) résumés beyond telling the user to type the details, verifying any claim.
