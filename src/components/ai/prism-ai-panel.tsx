"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoadingState, PrismOrb } from "@/components/ui/prism-orb";
import { ArrowUp, Check, FileText, MessageSquare, Paperclip, PencilLine, RefreshCw, Sparkles, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrismMark } from "@/components/brand/prism-mark";
import { applyDocOp, contextFor } from "@/lib/ai/ops";
import { assessCompleteness } from "@/lib/ai/completeness";
import { needsConfirmation, type AiOp, type ChatMessage, type OpOutcome, type TurnAttachment, type TurnEvent, type TurnResult } from "@/lib/ai/protocol";
import { fetchGithubRepos } from "@/lib/github";
import { detailsLinks, readDetails, withGithubLink, type DetailsInput } from "@/lib/profile-links";
import { YourDetails, detailsFrom } from "@/components/ai/your-details";
import { presetMap } from "@/lib/presets";
import type { AssetRef, PortfolioDoc } from "@/lib/schema";
import { themeMap, themeStyle } from "@/lib/themes";
import { postJson, uploadFile } from "@/lib/upload-client";
import { extOf, type UploadKind } from "@/lib/uploads";
import { cn } from "@/lib/utils";

/** What Prism Builder gives Prism AI. Every change goes through commit, so it is one undo step and autosaves. */
export interface AiBridge {
  /** The document as rendered now (for display). */
  doc: PortfolioDoc;
  /** The latest document, for event handlers (includes changes not yet rendered). */
  getDoc: () => PortfolioDoc;
  commit: (next: PortfolioDoc, label: string) => void;
  undo: () => OpOutcome;
  canUndo: boolean;
  publish: () => Promise<OpOutcome>;
  unpublish: () => Promise<OpOutcome>;
  published: boolean;
  selectedFacetId: string | null;
  conversation: { load: () => Promise<ChatMessage[]>; save: (m: ChatMessage[]) => Promise<void> };
  onUploaded?: (ref: AssetRef, kind: UploadKind) => Promise<void> | void;
  openManual: () => void;
}

type Pending = { id: string; file: File; kind: TurnAttachment["kind"]; status: "uploading" | "ready" | "error"; asset?: AssetRef; text?: string; error?: string };

const ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg,.webp,.glb,.stl,.csv,.json";

function kindFor(file: File, preferResume: boolean): TurnAttachment["kind"] | { error: string } {
  const ext = extOf(file.name);
  if (ext === "docx") return "resume";
  if (ext === "pdf") return preferResume ? "resume" : "document";
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return "image";
  if (["glb", "stl"].includes(ext)) return "model";
  if (["csv", "json"].includes(ext)) return "dataset";
  if (["xlsx", "xls"].includes(ext)) return { error: "Excel files can't be read yet. Save the sheet as CSV and attach that." };
  return { error: `${file.name}: this file type isn't supported. Use PDF, DOCX, images, GLB/STL models or CSV/JSON data.` };
}

const kindLabel: Record<TurnAttachment["kind"], string> = { resume: "Résumé", image: "Image", model: "3D model", document: "Document", dataset: "Data" };

export function PrismAiPanel({ bridge }: { bridge: AiBridge }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const uploads = useRef<(AssetRef & { kind?: string })[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const resumeIntent = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const lastRequest = useRef<{ text: string; attachments: Pending[] } | null>(null);

  const doc = bridge.doc;
  const completeness = useMemo(() => assessCompleteness(doc), [doc]);

  // Load the saved conversation once.
  useEffect(() => {
    let live = true;
    bridge.conversation.load().then((m) => { if (live) { setMessages(m); setLoaded(true); } }).catch(() => live && setLoaded(true));
    return () => { live = false; };
  }, [bridge.conversation]);

  const persist = useCallback((next: ChatMessage[]) => {
    bridge.conversation.save(next).catch(() => setNotice("The conversation could not be saved. Your portfolio itself is saved separately."));
  }, [bridge.conversation]);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [messages, draft, status]);

  async function addFiles(files: FileList | File[]) {
    setNotice(null);
    const preferResume = resumeIntent.current || (!doc.profile.name.trim() && !messages.some((m) => m.attachments?.some((a) => a.kind === "resume")));
    resumeIntent.current = false;
    for (const file of Array.from(files).slice(0, 8)) {
      const kind = kindFor(file, preferResume);
      if (typeof kind !== "string") { setNotice(kind.error); continue; }
      const id = Math.random().toString(36).slice(2);
      setPending((p) => [...p, { id, file, kind, status: "uploading" }]);
      try {
        if (kind === "dataset") {
          if (file.size > 100_000) throw new Error("Data files can be up to 100 kB.");
          const text = await file.text();
          setPending((p) => p.map((x) => (x.id === id ? { ...x, status: "ready", text } : x)));
        } else {
          const uploadKind: UploadKind = kind;
          const asset = await uploadFile(uploadKind, file);
          await bridge.onUploaded?.(asset, uploadKind);
          if (kind !== "resume") uploads.current.push({ ...asset, kind });
          setPending((p) => p.map((x) => (x.id === id ? { ...x, status: "ready", asset } : x)));
        }
      } catch (e) {
        setPending((p) => p.map((x) => (x.id === id ? { ...x, status: "error", error: e instanceof Error ? e.message : "Upload failed." } : x)));
      }
    }
  }

  /** Switches a PDF between "résumé" (read by Prism AI) and "document" (shown in the portfolio). Needs a re-upload as the other kind. */
  async function retype(p: Pending, kind: "resume" | "document") {
    setPending((list) => list.filter((x) => x.id !== p.id));
    resumeIntent.current = kind === "resume";
    await addFiles([p.file]);
  }

  /** Applies the model's operations to the real document, one at a time, and records what happened. */
  async function execute(ops: AiOp[]): Promise<{ outcomes: OpOutcome[]; deferred: AiOp[] }> {
    const outcomes: OpOutcome[] = [];
    const deferred: AiOp[] = [];
    let working = bridge.getDoc();
    let changed = false;
    const ctx = contextFor(working, uploads.current);
    const flush = (label: string) => { if (changed) { bridge.commit(working, label); changed = false; } };
    const seen = new Set<string>();
    for (const op of ops) {
      if (needsConfirmation(op)) {
        // The résumé extractor and the model can propose the same confirmation; show it once.
        // An unanswered contact card from an earlier turn already covers this.
        if (op.op === "set_profile" && messages.some((m) => m.ui?.pending?.some((x) => x.op === "set_profile"))) continue;
        const contact = deferred.find((d) => d.op === "set_profile");
        if (op.op === "set_profile" && contact) {
          contact.profile = { ...contact.profile, ...op.profile };
          contact.summary = `Show ${Object.entries(contact.profile ?? {}).filter(([k]) => k === "email" || k === "location").map(([k, v]) => `${k} ${String(v)}`).join(" and ")} on your Prism Profile`;
          continue;
        }
        const sig = JSON.stringify({ op: op.op, facetId: op.facetId, profile: op.profile });
        if (!seen.has(sig)) { seen.add(sig); deferred.push(op); }
        continue;
      }
      if (op.op === "undo") {
        flush("Prism AI changes");
        outcomes.push(bridge.undo());
        working = bridge.getDoc();
        continue;
      }
      if (op.op === "publish" || op.op === "unpublish") { deferred.push(op); continue; }
      if (op.op === "import_github") {
        try {
          const items = await fetchGithubRepos(op.username ?? "");
          const existing = (op.facetId && working.blocks.find((b) => b.id === (ctx.aliases.get(op.facetId!) ?? op.facetId))) || working.blocks.find((b) => b.type === "repos");
          const sub: AiOp = existing
            ? { op: "update_facet", facetId: existing.id, data: { username: op.username, items, importedAt: new Date().toISOString() } }
            : { op: "add_facet", facetType: "repos", data: { username: op.username, items, importedAt: new Date().toISOString() } };
          const r = applyDocOp(working, sub, ctx);
          if (r.outcome.ok) { working = r.doc; changed = true; }
          // The person gave their GitHub name, so their GitHub address goes on the profile too (unless it already links there).
          let linkAdded = false;
          if (r.outcome.ok) {
            const links = withGithubLink(working.profile.links, op.username ?? "");
            if (links !== working.profile.links) {
              const lr = applyDocOp(working, { op: "set_profile", profile: { links } }, ctx);
              if (lr.outcome.ok) { working = lr.doc; linkAdded = true; }
            }
          }
          outcomes.push({ op: op.op, ok: r.outcome.ok, message: r.outcome.ok ? `Imported ${items.length} repositories from GitHub user ${op.username}${linkAdded ? " and added your GitHub link to your profile" : ""}` : r.outcome.message });
        } catch (e) {
          outcomes.push({ op: op.op, ok: false, message: e instanceof Error ? e.message : "GitHub import failed." });
        }
        continue;
      }
      const r = applyDocOp(working, op, ctx);
      if (r.outcome.ok) { working = r.doc; changed = true; }
      outcomes.push(r.outcome);
    }
    flush("Prism AI changes");
    return { outcomes, deferred };
  }

  /**
   * Saves the start screen's "Your details" card straight into the profile, with no model call. A GitHub username also
   * imports the person's public repositories. Resolves with a sentence for the card; throws an Error to show a problem.
   */
  async function saveDetails(input: DetailsInput): Promise<string> {
    const read = readDetails(input);
    if (!read.ok) throw new Error(read.error);
    const base = bridge.getDoc();
    const ctx = contextFor(base, uploads.current);
    const profile: { email?: string; links?: { label: string; url: string }[] } = {};
    if (read.email && read.email !== base.profile.email) profile.email = read.email;
    const links = detailsLinks(base.profile.links, read);
    if (JSON.stringify(links) !== JSON.stringify(base.profile.links)) profile.links = links;
    const done: string[] = [];
    if (Object.keys(profile).length) {
      const r = applyDocOp(base, { op: "set_profile", profile }, ctx);
      if (!r.outcome.ok) throw new Error(r.outcome.message);
      bridge.commit(r.doc, "Your details");
      if (profile.email) done.push("email");
      if (read.linkedin) done.push("LinkedIn link");
      if (read.github) done.push("GitHub link");
    }
    if (read.github) {
      const { outcomes } = await execute([{ op: "import_github", username: read.github }]);
      const o = outcomes[0];
      if (o && !o.ok) throw new Error(`${done.length ? `Saved your ${done.join(", ")}. ` : ""}${o.message}`);
      if (o?.ok) done.push("public repositories");
    }
    return done.length ? `Saved: ${done.join(", ")}. You can change them later in the Profile tab.` : "Those details are already saved.";
  }
  async function send(text: string, attachments: Pending[] = pending.filter((p) => p.status === "ready")) {
    const clean = text.trim();
    if ((!clean && !attachments.length) || busy) return;
    if (pending.some((p) => p.status === "uploading")) { setNotice("Wait for the uploads to finish."); return; }
    setNotice(null);
    lastRequest.current = { text: clean, attachments };
    const userMsg: ChatMessage = { role: "user", text: clean, attachments: attachments.length ? attachments.map((a) => ({ kind: a.kind, name: a.file.name, asset: a.kind === "resume" ? a.asset : undefined })) : undefined };
    const history = [...messages.filter((m) => !m.ui?.error), userMsg];
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setPending([]);
    setBusy(true);
    setStatus("Thinking…");
    setDraft("");
    const controller = new AbortController();
    abort.current = controller;
    let result: TurnResult | null = null;
    let invalid: OpOutcome[] = [];
    let errorText: string | null = null;
    try {
      const res = await postJson("/api/ai/turn", {
        doc: bridge.getDoc(),
        messages: history.slice(-20).map(({ ui: _ui, ...m }) => { void _ui; return { ...m, text: m.text.slice(0, 6000) }; }),
        attachments: attachments.map((a) => ({ kind: a.kind, name: a.file.name, asset: a.asset, text: a.text })),
        published: bridge.published,
        selectedFacetId: bridge.selectedFacetId,
      }, { signal: controller.signal });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Prism AI is unavailable (${res.status}). Manual editing still works.`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line) as TurnEvent;
          if (ev.type === "status") setStatus(ev.text);
          else if (ev.type === "reply") { setStatus(null); setDraft((d) => d + ev.text); }
          else if (ev.type === "final") { result = ev.result; invalid = (ev.invalid ?? []).map((x) => ({ op: x.op, ok: false, message: x.message })); }
          else if (ev.type === "error") errorText = ev.message;
        }
      }
    } catch (e) {
      errorText = controller.signal.aborted ? "Stopped." : e instanceof Error ? e.message : "Prism AI could not answer.";
    }
    let assistant: ChatMessage;
    if (result) {
      const r: TurnResult = result;
      setStatus(r.operations.length ? `Applying ${r.operations.length} change${r.operations.length === 1 ? "" : "s"}…` : null);
      const executed = await execute(r.operations);
      const outcomes = [...executed.outcomes, ...invalid];
      const deferred = executed.deferred;
      // The reply is written before anything runs. If it claims a change that is still waiting for the
      // user's confirmation, replace it: the assistant must not report work that has not happened.
      const claims = /\b(i've|i have|has been|have been|is now|are now|now live|successfully)\b[^.]*\b(publish|unpublish|remov|delet|live|offline)/i;
      let text = deferred.length && claims.test(r.reply) ? `This needs your confirmation before it happens. Review it below.` : r.reply;
      // Contact details are not public until confirmed: drop sentences that say otherwise, then say so once.
      const contactPending = deferred.some((d) => d.op === "set_profile") || messages.some((m) => m.ui?.pending?.some((x) => x.op === "set_profile"));
      if (contactPending) {
        const kept = (text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [text]).filter((sn) => !/\b(e-?mail|contact details|location)\b/i.test(sn) || /\?/.test(sn));
        text = kept.join("").trim() || text;
        if (deferred.some((d) => d.op === "set_profile")) text += " Your email shows on your Prism Profile only after you confirm below.";
      }
      assistant = {
        role: "assistant", text, outcomes: outcomes.length ? outcomes : undefined,
        ui: { quickReplies: r.quickReplies, templateSuggestions: r.templateSuggestions.filter((s, _i, all) => s.presetId !== "blank" || all.every((x) => x.presetId === "blank")), missing: r.missing, pending: deferred.length ? deferred : undefined, profession: r.profession ?? undefined },
      };
    } else {
      assistant = { role: "assistant", text: errorText ?? "Prism AI could not answer.", ui: { error: true } };
    }
    const next = [...history, assistant];
    setMessages(next);
    if (!assistant.ui?.error) persist(next);
    setBusy(false);
    setStatus(null);
    setDraft("");
    abort.current = null;
  }

  /** Runs or cancels an operation that waited for confirmation, and records the real result on that message. */
  async function resolvePending(index: number, op: AiOp, confirmed: boolean) {
    let outcome: OpOutcome;
    try {
      if (!confirmed) outcome = { op: op.op, ok: false, message: "Cancelled by you" };
      else if (op.op === "publish") outcome = await bridge.publish();
      else if (op.op === "unpublish") outcome = await bridge.unpublish();
      else {
        const ctx = contextFor(bridge.getDoc(), uploads.current);
        const r = applyDocOp(bridge.getDoc(), op, ctx);
        if (r.outcome.ok) bridge.commit(r.doc, r.outcome.message);
        outcome = r.outcome;
      }
    } catch (e) {
      outcome = { op: op.op, ok: false, message: e instanceof Error ? e.message : "This change failed." };
    }
    setMessages((list) => {
      const next = list.map((m, i) => i !== index ? m : {
        ...m,
        outcomes: [...(m.outcomes ?? []), outcome],
        ui: { ...m.ui, pending: (m.ui?.pending ?? []).filter((p) => p !== op) },
      });
      persist(next);
      return next;
    });
  }

  function applyTemplate(index: number, s: NonNullable<TurnResult["templateSuggestions"]>[number]) {
    const ops: AiOp[] = [];
    if (presetMap[s.presetId]) ops.push({ op: "apply_template", presetId: s.presetId });
    ops.push({ op: "set_theme", theme: { id: s.themeId, mode: s.mode, accent: s.accent } });
    void execute(ops).then(({ outcomes }) => setMessages((list) => {
      const next = list.map((m, i) => (i === index ? { ...m, outcomes: [...(m.outcomes ?? []), ...outcomes] } : m));
      persist(next);
      return next;
    }));
  }

  const last = messages[messages.length - 1];
  const empty = loaded && messages.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header: identity, completeness, undo */}
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <PrismMark size={22} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Prism AI</p>
          <p className="text-[11px] text-muted-foreground">Uses only what you tell it. You approve publishing and removals.</p>
        </div>
        <div className="text-right" title={completeness.gaps.map((g) => g.text).join("\n") || "Nothing obvious is missing"}>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Complete</p>
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted"><div className="bg-spectrum h-full" style={{ width: `${completeness.score}%` }} /></div>
            <span className="text-xs font-medium tabular-nums">{completeness.score}%</span>
          </div>
        </div>
        <Button size="icon-sm" variant="ghost" disabled={!bridge.canUndo || busy} onClick={() => { const o = bridge.undo(); setNotice(o.message); }} aria-label="Undo last change" title="Undo last change"><Undo2 /></Button>
      </div>

      {/* Conversation */}
      <div ref={scroller} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-live="polite">
        {!loaded ? <LoadingState label="Loading conversation" /> : null}
        {empty ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Build your Prism by talking</h2>
              <p className="mt-1 text-sm text-muted-foreground">Prism AI asks about your work, fills the facets and shows the result on the right. You can switch to manual editing at any time; nothing is lost.</p>
            </div>
            <div className="grid gap-2">
              <button className="spectrum-border flex items-start gap-3 rounded-xl p-3 text-left" onClick={() => { resumeIntent.current = true; fileInput.current?.click(); }}>
                <FileText size={18} className="mt-0.5 shrink-0" style={{ color: "var(--spectrum-1)" }} />
                <span><span className="block text-sm font-semibold">Upload your résumé</span><span className="block text-xs text-muted-foreground">PDF or DOCX. Prism AI reads it, then asks only about what&apos;s missing.</span></span>
              </button>
              <button className="flex items-start gap-3 rounded-xl border bg-card p-3 text-left hover:border-primary" onClick={() => send("I'd like to build my Prism from scratch by answering your questions.")}>
                <MessageSquare size={18} className="mt-0.5 shrink-0" style={{ color: "var(--spectrum-2)" }} />
                <span><span className="block text-sm font-semibold">Start from scratch</span><span className="block text-xs text-muted-foreground">Answer a few questions about your profession and work.</span></span>
              </button>
              <YourDetails initial={detailsFrom(doc.profile)} disabled={busy} onSave={saveDetails} />
              <button className="flex items-center gap-2 px-1 text-left text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={bridge.openManual}><PencilLine size={14} /> Build manually instead</button>
            </div>
          </div>
        ) : null}

        {messages.map((m, i) => m.role === "user" ? (
          <div key={i} className="ml-8 rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-primary-foreground">
            {m.text ? <p className="whitespace-pre-wrap">{m.text}</p> : null}
            {m.attachments?.length ? <p className="mt-1 text-xs opacity-80">{m.attachments.map((a) => `${kindLabel[a.kind]}: ${a.name}`).join(" · ")}</p> : null}
          </div>
        ) : (
          <div key={i} className="space-y-2">
            <div className={cn("text-sm", m.ui?.error && "rounded-lg bg-destructive/10 p-2 text-destructive")}>
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.ui?.error && i === messages.length - 1 && lastRequest.current ? (
                <Button size="xs" variant="outline" className="mt-2" onClick={() => { const r = lastRequest.current!; setMessages((list) => list.slice(0, -2)); void send(r.text, r.attachments); }}><RefreshCw /> Try again</Button>
              ) : null}
            </div>
            {m.ui?.profession ? <p className="text-[11px] text-muted-foreground">Profession: {m.ui.profession.primary}{m.ui.profession.disciplines.length ? ` · ${m.ui.profession.disciplines.join(", ")}` : ""}</p> : null}
            {m.outcomes?.length ? (
              <ul className="space-y-0.5 rounded-lg border bg-card p-2 text-xs" aria-label="Changes made">
                {m.outcomes.map((o, j) => (
                  <li key={j} className={cn("flex gap-1.5", !o.ok && "text-muted-foreground")}>
                    {o.ok ? <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" /> : <X size={13} className="mt-0.5 shrink-0 text-destructive" />}
                    <span>{o.message}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {m.ui?.pending?.map((op, j) => (
              <div key={j} className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950" role="group" aria-label="Needs your confirmation">
                <p className="font-medium">{needsConfirmation(op) ?? "Confirm this change"}</p>
                {op.summary ? <p className="mt-0.5">{op.summary}</p> : null}
                {op.op === "set_profile" && op.profile && !op.summary ? <p className="mt-0.5">{Object.entries(op.profile).filter(([k]) => k === "email" || k === "location").map(([k, v]) => `${k}: ${String(v)}`).join(" · ")}</p> : null}
                <div className="mt-2 flex gap-2">
                  <Button size="xs" onClick={() => resolvePending(i, op, true)}>Confirm</Button>
                  <Button size="xs" variant="outline" onClick={() => resolvePending(i, op, false)}>Cancel</Button>
                </div>
              </div>
            ))}
            {m.ui?.templateSuggestions?.length ? (
              <div className="grid gap-2">
                {m.ui.templateSuggestions.filter((s) => presetMap[s.presetId]).map((s, j) => {
                  const style = themeStyle({ id: s.themeId, mode: s.mode ?? "light", accent: s.accent ?? "blue" }) as Record<string, string>;
                  return (
                    <div key={j} className="flex items-center gap-3 rounded-lg border bg-card p-2">
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md border" style={{ background: style["--pf-bg"] }} aria-hidden>
                        <div className="mx-1.5 mt-2 h-1.5 w-8 rounded" style={{ background: style["--pf-fg"] }} />
                        <div className="mx-1.5 mt-1 h-1 w-5 rounded" style={{ background: style["--pf-accent"] }} />
                        <div className="mx-1.5 mt-1.5 flex gap-0.5">{[0, 1, 2].map((k) => <div key={k} className="h-3 w-3 rounded-sm" style={{ background: style["--pf-card"], border: "1px solid " + style["--pf-border"] }} />)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{presetMap[s.presetId].name} · {themeMap[s.themeId].name}{s.mode === "dark" ? " dark" : ""}</p>
                        <p className="text-[11px] text-muted-foreground">{s.reason}</p>
                      </div>
                      <Button size="xs" variant="outline" disabled={busy} onClick={() => applyTemplate(i, s)}>Use</Button>
                    </div>
                  );
                })}
              </div>
            ) : null}
            {i === messages.length - 1 && m.ui?.missing && m.ui.missing.length > 1 ? (
              <p className="text-[11px] text-muted-foreground">{m.ui.missing.length - 1} more topic{m.ui.missing.length - 1 === 1 ? "" : "s"} to cover after this, one at a time.</p>
            ) : null}
            {i === messages.length - 1 && m.ui?.quickReplies?.length && !busy ? (
              <div className="flex flex-wrap gap-1.5">{m.ui.quickReplies.map((q, j) => (
                <button key={j} onClick={() => send(q)} className="rounded-full border bg-background px-2.5 py-1 text-xs hover:border-primary">{q}</button>
              ))}</div>
            ) : null}
          </div>
        ))}

        {busy ? (
          <div className="space-y-1 text-sm">
            {draft ? <p className="whitespace-pre-wrap">{draft}</p> : null}
            {status ? <p className="flex items-center gap-2 text-xs text-muted-foreground"><PrismOrb /> {status}</p> : null}
          </div>
        ) : null}

        {!busy && last?.role === "assistant" && !last.ui?.error && completeness.gaps.length && messages.length > 2 ? (
          <div className="flex flex-wrap gap-1.5" aria-label="Suggestions">
            {completeness.gaps.slice(0, 3).map((g) => (
              <button key={g.id} onClick={() => send(g.prompt)} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"><Sparkles size={11} /> {g.text}</button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Composer */}
      <div className="border-t p-2"
        onDragOver={(e) => { e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files); }}>
        {notice ? <p role="status" className="mb-1.5 text-xs text-muted-foreground">{notice}</p> : null}
        {pending.length ? (
          <ul className="mb-2 flex flex-wrap gap-1.5">
            {pending.map((p) => (
              <li key={p.id} data-upload={p.status} className={cn("flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs", p.status === "error" && "border-destructive/40 text-destructive")}>
                {p.status === "uploading" ? <PrismOrb /> : <Paperclip size={12} />}
                <span className="max-w-36 truncate" title={p.file.name}>{p.file.name}</span>
                <span className="text-muted-foreground">{p.status === "error" ? p.error : kindLabel[p.kind]}</span>
                {p.status === "ready" && extOf(p.file.name) === "pdf" ? (
                  <button className="underline" onClick={() => retype(p, p.kind === "resume" ? "document" : "resume")}>{p.kind === "resume" ? "It's a document" : "It's my résumé"}</button>
                ) : null}
                <button onClick={() => setPending((list) => list.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.file.name}`}><X size={12} /></button>
              </li>
            ))}
          </ul>
        ) : null}
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
          <input ref={fileInput} type="file" multiple accept={ACCEPT} className="sr-only" aria-label="Attach files" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ""; }} />
          <Button type="button" size="icon" variant="ghost" onClick={() => fileInput.current?.click()} aria-label="Attach files" title="Attach a résumé, images, 3D models, PDFs or CSV data"><Paperclip /></Button>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder={empty ? "Or just tell me what you do…" : "Ask Prism AI to change something…"}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
            aria-label="Message Prism AI" className="max-h-40 min-h-9 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          {busy ? (
            <Button type="button" size="icon" variant="outline" onClick={() => abort.current?.abort()} aria-label="Stop"><X /></Button>
          ) : (
            <Button type="submit" size="icon" disabled={pending.some((p) => p.status === "uploading") || (!input.trim() && !pending.some((p) => p.status === "ready"))} aria-label="Send" title={pending.some((p) => p.status === "uploading") ? "Waiting for the upload to finish" : "Send"}><ArrowUp /></Button>
          )}
        </form>
      </div>
    </div>
  );
}

