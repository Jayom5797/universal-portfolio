"use client";

import Link from "next/link";
import { PrismOrb } from "@/components/ui/prism-orb";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Check, ExternalLink, Globe, Info, Monitor, Palette, PanelLeftClose, Pencil, PanelLeftOpen, Plus, Smartphone, Redo2, Sparkles, Undo2, User, LayoutList, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { blockDefinitions, getBlockDefinition, type BlockCategory, type Field } from "@/blocks/definitions";
import { FieldForm } from "@/components/editor/field-form";
import { SectionList } from "@/components/editor/section-list";
import { CsvImport, GithubImport } from "@/components/editor/block-tools";
import { EditorEnvProvider, type EditorEnv } from "@/components/editor/editor-env";
import { DesignControls } from "@/components/editor/design-controls";
import { SectionFrame, type RegenRequest } from "@/components/editor/section-frame";
import { AddressDialog } from "@/components/editor/address-dialog";
import { PortfolioRenderer } from "@/components/portfolio/portfolio-renderer";
import { applyPatches, blockName, capability, type Patch } from "@/lib/ai/regenerate";
import { staticResolver } from "@/components/portfolio/assets";
import { collectAssetKeys, createBlock, isUploadedKey, parseDoc } from "@/lib/doc";
import { sameDesign } from "@/lib/design";
import { accentIds, newId, themeIds, type Block, type BlockDesign, type PortfolioDoc, type Profile } from "@/lib/schema";
import { lookOf, withLook, type Look } from "@/lib/look";
import { DirectionControls } from "@/components/editor/direction-controls";
import { layoutChoices, withLayout } from "@/lib/skills/design-apply";
import { accents, themeMap } from "@/lib/themes";
import { withGithubLink } from "@/lib/profile-links";
import { cn } from "@/lib/utils";
import { PrismAiPanel, type AiBridge } from "@/components/ai/prism-ai-panel";
import type { ChatMessage, OpOutcome } from "@/lib/ai/protocol";

export interface Persistence {
  mode: "guest" | "owner";
  save: (doc: PortfolioDoc) => Promise<void>;
  publish?: (doc: PortfolioDoc) => Promise<void>;
  unpublish?: () => Promise<void>;
  slug?: string;
  /** Moves the portfolio to a new address and returns the address that was saved. Owners only. */
  rename?: (slug: string) => Promise<string>;
  publishedAt?: string | null;
  env: EditorEnv;
  /** Prism AI conversation storage; present only for signed-in owners. */
  ai?: { load: () => Promise<ChatMessage[]>; save: (m: ChatMessage[]) => Promise<void> };
  initialTab?: Tab;
}

export type Tab = "ai" | "facets" | "profile" | "theme";
const MAX_UNDO = 30;
type SaveState = "saved" | "saving" | "dirty" | "error";

const profileFields: Field[] = [
  { kind: "text", name: "name", label: "Full name" },
  { kind: "text", name: "headline", label: "Headline", placeholder: "Mechanical design engineer" },
  { kind: "textarea", name: "bio", label: "Short bio" },
  { kind: "text", name: "location", label: "Location (optional)" },
  { kind: "text", name: "email", label: "Contact email (shown publicly if the contact section shows it)" },
  { kind: "asset", name: "avatar", label: "Profile photo", accept: "image" },
  { kind: "list", name: "links", label: "Professional links", itemLabel: "Link", max: 12, fields: [
    { kind: "text", name: "label", label: "Label", placeholder: "LinkedIn" },
    { kind: "url", name: "url", label: "URL" },
  ] },
];

const categoryLabels: Record<BlockCategory, string> = { profile: "About you", work: "Your work", media: "Images, models and files", data: "Numbers and charts", general: "Other" };
/** The sections most people want first. The picker shows the ones a page does not have yet at the top. */
const SUGGESTED_TYPES = ["about", "skills", "experience", "projects", "education", "achievements", "contact"];

export function Builder({ initial, persistence, heading }: { initial: PortfolioDoc; persistence: Persistence; heading: string }) {
  const [doc, setDoc] = useState<PortfolioDoc>(initial);
  const [tab, setTab] = useState<Tab>(persistence.initialTab ?? "facets");
  const [panelWidth, setPanelWidth] = useState(persistence.initialTab === "ai" ? 440 : 360);
  const [collapsed, setCollapsed] = useState(false);
  // Undo history: one entry per Prism AI change set. docRef always holds the latest document synchronously.
  // A Prism AI change set is a snapshot of the document before it. A design change (a layout, a reset) is only that section's
  // design before and after, so undoing it leaves any text typed since untouched. Redo replays what was undone.
  // A "look" change (theme, mode, accent, direction, motion, profession, and the designs a plan sets) is the look before and after. Like a
  // design step it is laid over the current document, so undoing it never reverts words typed since.
  type Step = { kind: "doc"; doc: PortfolioDoc; label: string } | { kind: "design"; blockId: string; before: BlockDesign | undefined; after: BlockDesign | undefined; label: string } | { kind: "look"; before: Look; after: Look; label: string };
  const [history, setHistory] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);
  const docRef = useRef<PortfolioDoc>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  // The address (/p/<slug>) can change, so it lives in state; the ref lets a publish that follows a rename see the new one.
  const [slug, setSlug] = useState(persistence.slug ?? "");
  const slugRef = useRef(persistence.slug ?? "");
  const [addressDialog, setAddressDialog] = useState<null | "edit" | "publish">(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [lastSaved, setLastSaved] = useState<PortfolioDoc>(initial);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const validation = useMemo(() => parseDoc(doc), [doc]);
  const error = validation.ok ? saveError : validation.error;
  const save: SaveState = saveError ? "error" : saving ? "saving" : doc !== lastSaved ? "dirty" : "saved";
  const [publishing, setPublishing] = useState(false);
  const [publishedAt, setPublishedAt] = useState(persistence.publishedAt ?? null);
  const [publishMsg, setPublishMsg] = useState<string | null>(null);
  // Regenerate: the section being rewritten now, and the result or reason shown above the preview.
  const [regenId, setRegenId] = useState<string | null>(null);
  const [regenNote, setRegenNote] = useState<{ tone: "ok" | "info" | "error"; text: string } | null>(null);
  const [regenSteps, setRegenSteps] = useState<string[]>([]);
  const regenAbort = useRef<AbortController | null>(null);
  useEffect(() => () => regenAbort.current?.abort(), []);
  useEffect(() => { docRef.current = doc; }, [doc]);
  // Keyboard undo and redo. A text field keeps its own undo; everywhere else the keys move through the editor's history.
  // Redo is Ctrl+Shift+Z or Ctrl+Y (Windows, Linux), and Shift+Cmd+Z on a Mac.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      const wantsRedo = (key === "z" && e.shiftKey) || (key === "y" && e.ctrlKey && !e.metaKey && !e.shiftKey);
      const wantsUndo = key === "z" && !e.shiftKey;
      if (!wantsUndo && !wantsRedo) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      const typing = !!el && (el.isContentEditable || el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|range|submit|reset|file|color)$/i.test((el as HTMLInputElement).type)));
      if (typing) return;
      e.preventDefault();
      setPublishMsg((wantsRedo ? redo() : undo()).message);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // Debounced autosave of valid documents. Invalid documents are never saved; the error is shown instead.
  useEffect(() => {
    if (doc === lastSaved || !validation.ok) return;
    const valid = validation.doc;
    const t = setTimeout(async () => {
      setSaving(true);
      try { await persistence.save(valid); setSaveError(null); setLastSaved(doc); }
      catch (e) { setSaveError(e instanceof Error ? e.message : "Could not save."); }
      finally { setSaving(false); }
    }, 700);
    return () => clearTimeout(t);
  }, [doc, lastSaved, validation, persistence]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (save === "dirty" || save === "saving") e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [save]);

  // Signed URLs for the owner's own uploads.
  const [signed, setSigned] = useState<Record<string, string>>({});
  const keys = useMemo(() => collectAssetKeys(doc).filter(isUploadedKey), [doc]);
  useEffect(() => {
    const missing = keys.filter((k) => !signed[k]);
    if (!missing.length || persistence.mode !== "owner") return;
    fetch("/api/assets/urls", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ keys: missing }) })
      .then((r) => (r.ok ? r.json() : { urls: {} }))
      .then((j) => setSigned((s) => ({ ...s, ...j.urls })))
      .catch(() => {});
  }, [keys, signed, persistence.mode]);
  const resolver = useMemo(() => staticResolver(signed), [signed]);

  const setBlocks = useCallback((blocks: Block[]) => setDoc((d) => ({ ...d, blocks })), []);
  const updateBlock = (id: string, patch: Partial<Block>) => setDoc((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const selected = doc.blocks.find((b) => b.id === selectedId) ?? null;

  /** After a GitHub import in the repositories facet: puts the person's GitHub address on the profile unless it is already there. */
  function addGithubLink(username: string): boolean {
    if (withGithubLink(docRef.current.profile.links, username) === docRef.current.profile.links) return false;
    setDoc((d) => ({ ...d, profile: { ...d.profile, links: withGithubLink(d.profile.links, username) } }));
    return true;
  }

  function addBlock(type: string) {
    const block = createBlock(type);
    setDoc((d) => {
      const i = selectedId ? d.blocks.findIndex((b) => b.id === selectedId) : -1;
      const blocks = [...d.blocks];
      blocks.splice(i >= 0 ? i + 1 : blocks.length, 0, block);
      return { ...d, blocks };
    });
    setAdding(false);
    setSelectedId(block.id);
    setTimeout(() => document.getElementById(`s-${block.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function duplicate(id: string) {
    setDoc((d) => {
      const i = d.blocks.findIndex((b) => b.id === id);
      const copy = { ...structuredClone(d.blocks[i]), id: newId() };
      const blocks = [...d.blocks];
      blocks.splice(i + 1, 0, copy);
      return { ...d, blocks };
    });
  }

  /** confirmed=true when the user already approved it on a Prism AI confirmation card. */
  async function publish(confirmed = false): Promise<OpOutcome> {
    const fail = (message: string): OpOutcome => { setPublishMsg(message); return { op: "publish", ok: false, message }; };
    if (!persistence.publish) return fail("Sign in to publish your Prism.");
    const parsed = parseDoc(docRef.current);
    if (!parsed.ok) return fail(`Fix this before publishing: ${parsed.error}`);
    if (!confirmed && parsed.doc.isDemo && !confirm("This Prism still contains the fictional sample content. Publish it anyway, labelled as a demo?")) return fail("Publishing cancelled.");
    setPublishing(true); setPublishMsg(null);
    try {
      await persistence.publish(parsed.doc);
      setPublishedAt(new Date().toISOString());
      const message = `Published. Your Prism Profile now shows this version at /p/${slugRef.current}.`;
      setPublishMsg(message);
      return { op: "publish", ok: true, message };
    } catch (e) { return fail(e instanceof Error ? e.message : "Publishing failed."); }
    finally { setPublishing(false); }
  }

  async function unpublish(confirmed = false): Promise<OpOutcome> {
    if (!persistence.unpublish) return { op: "unpublish", ok: false, message: "Nothing to unpublish." };
    if (!confirmed && !confirm("Take your Prism Profile offline? The draft stays.")) return { op: "unpublish", ok: false, message: "Cancelled." };
    setPublishing(true);
    try {
      await persistence.unpublish();
      setPublishedAt(null);
      const message = "Unpublished. The Prism Profile link now shows not found.";
      setPublishMsg(message);
      return { op: "unpublish", ok: true, message };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not unpublish.";
      setPublishMsg(message);
      return { op: "unpublish", ok: false, message };
    } finally { setPublishing(false); }
  }

  function commitFromAi(next: PortfolioDoc, label: string) {
    const before = docRef.current;
    setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { kind: "doc", doc: before, label }]);
    setFuture([]);
    docRef.current = next;
    setDoc(next);
  }
  const withDesign = (d: PortfolioDoc, blockId: string, design: BlockDesign | undefined): PortfolioDoc => ({ ...d, blocks: d.blocks.map((b) => (b.id === blockId ? { ...b, design } : b)) });
  /** Changes one section's design as an undoable step. Choosing a layout, or resetting the design, goes through here and uses no AI. */
  function commitDesign(blockId: string, after: BlockDesign | undefined, label: string) {
    const current = docRef.current;
    const block = current.blocks.find((b) => b.id === blockId);
    if (!block || sameDesign(block, { design: after })) return;
    setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { kind: "design", blockId, before: block.design, after, label }]);
    setFuture([]);
    const next = withDesign(current, blockId, after);
    docRef.current = next;
    setDoc(next);
  }
  function setLayout(blockId: string, layoutId: string | null) {
    const block = docRef.current.blocks.find((b) => b.id === blockId);
    if (!block) return;
    const name = layoutId ? layoutChoices(block.type).find((c) => c.id === layoutId)?.name ?? "layout" : "the default";
    commitDesign(blockId, withLayout(block, layoutId), `Layout: ${name}`);
  }
  /** Changes the theme, direction, motion, profession or section designs as one undoable step. The content of `next` is ignored: only its look is applied. No AI is involved. */
  function commitLook(next: PortfolioDoc, label: string) {
    const current = docRef.current;
    const before = lookOf(current);
    const after = lookOf(next);
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { kind: "look", before, after, label }]);
    setFuture([]);
    const applied = withLook(current, after);
    docRef.current = applied;
    setDoc(applied);
  }
  function undo(): OpOutcome {
    const last = history[history.length - 1];
    if (!last) return { op: "undo", ok: false, message: "There is no change to undo." };
    setHistory((h) => h.slice(0, -1));
    const current = docRef.current;
    if (last.kind === "doc") {
      setFuture((f) => [...f, { kind: "doc", doc: current, label: last.label }]);
      docRef.current = last.doc;
      setDoc(last.doc);
    } else if (last.kind === "look") {
      setFuture((f) => [...f, last]);
      const next = withLook(current, last.before);
      docRef.current = next;
      setDoc(next);
    } else {
      setFuture((f) => [...f, last]);
      const next = withDesign(current, last.blockId, last.before);
      docRef.current = next;
      setDoc(next);
    }
    return { op: "undo", ok: true, message: `Undid: ${last.label}` };
  }
  function redo(): OpOutcome {
    const step = future[future.length - 1];
    if (!step) return { op: "redo", ok: false, message: "There is nothing to redo." };
    setFuture((f) => f.slice(0, -1));
    const current = docRef.current;
    if (step.kind === "doc") {
      setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { kind: "doc", doc: current, label: step.label }]);
      docRef.current = step.doc;
      setDoc(step.doc);
    } else if (step.kind === "look") {
      setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), step]);
      const next = withLook(current, step.after);
      docRef.current = next;
      setDoc(next);
    } else {
      setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), step]);
      const next = withDesign(current, step.blockId, step.after);
      docRef.current = next;
      setDoc(next);
    }
    return { op: "redo", ok: true, message: `Redid: ${step.label}` };
  }

  /**
   * Asks Prism AI (Amazon Nova Pro) to reword one section. The server returns patches and changes nothing itself. They are
   * applied only to text that is still what the request saw, so typing during the wait is never overwritten, and the
   * result is one undo step that autosaves like any other edit.
   */
  async function regenerate(blockId: string, req: RegenRequest): Promise<boolean> {
    if (regenId) return false;
    const block = docRef.current.blocks.find((b) => b.id === blockId);
    if (!block) return false;
    const name = blockName(block);
    const valid = parseDoc(docRef.current);
    if (!valid.ok) { setRegenNote({ tone: "error", text: `Fix this before regenerating: ${valid.error}` }); return false; }
    const ctrl = new AbortController();
    regenAbort.current = ctrl;
    setRegenId(blockId);
    setRegenSteps([]);
    setRegenNote(null);
    try {
      const res = await fetch("/api/ai/regenerate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doc: valid.doc, blockId, details: req.details || undefined, tone: req.tone, length: req.length, text: req.text, design: req.design, wishes: req.wishes || undefined, stream: true }),
        signal: ctrl.signal,
      });
      type Answer = { error?: string; patches?: Patch[]; summary?: string; message?: string | null };
      let j: Answer | null = null;
      if (res.ok && res.body && (res.headers.get("content-type") ?? "").includes("ndjson")) {
        // Progress arrives one JSON object per line. The last line is the answer or an error.
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        const take = (line: string) => {
          if (!line.trim()) return;
          const m = JSON.parse(line) as { status?: string; done?: Answer; error?: string };
          if (m.status) setRegenSteps((s) => (s[s.length - 1] === m.status ? s : [...s, m.status as string]));
          else if (m.done) j = m.done;
          else if (m.error) j = { error: m.error };
        };
        for (;;) {
          const { value, done } = await reader.read();
          if (value) buf += dec.decode(value, { stream: !done });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          lines.forEach(take);
          if (done) break;
        }
        take(buf);
      } else {
        j = (await res.json().catch(() => null)) as Answer | null;
      }
      const got = j as Answer | null;
      if (!res.ok || !got?.patches) throw new Error(got?.error ?? "Prism AI could not answer right now. Your section is unchanged.");
      j = got;      if (!got.patches.length) { setRegenNote({ tone: "info", text: `${name}: ${got.message ?? "Nothing was changed."}` }); return false; }
      const { doc: next, applied, skipped } = applyPatches(docRef.current, got.patches);
      if (!applied) { setRegenNote({ tone: "info", text: `${name} was edited while Prism AI was working, so its new wording was not used and nothing was replaced.` }); return false; }
      commitFromAi(next, `Regenerate ${name}`);
      const left = skipped ? ` ${skipped} text${skipped > 1 ? "s" : ""} you edited meanwhile ${skipped > 1 ? "were" : "was"} left as you wrote ${skipped > 1 ? "them" : "it"}.` : "";
      setRegenNote({ tone: "ok", text: `${got.summary ?? `Updated ${name}.`}${left} Undo brings the old wording back.` });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return false;
      setRegenNote({ tone: "error", text: e instanceof Error ? e.message : "Something went wrong. Your section is unchanged." });
      return false;
    } finally {
      if (regenAbort.current === ctrl) regenAbort.current = null;
      setRegenId(null);
    }
  }

  /** Wraps a section of the preview in its rounded box and Regenerate button. */
  function renderSection(b: Block, content: ReactNode) {
    return (
      <SectionFrame
        name={blockName(b)}
        cap={capability(doc, b)}
        busy={regenId === b.id}
        locked={!!regenId && regenId !== b.id}
        steps={regenSteps}
        hasDesign={!!b.design}
        onCancel={() => regenAbort.current?.abort()}
        onRegenerate={(req) => regenerate(b.id, req)}
        onExplain={(text) => setRegenNote({ tone: "info", text })}
      >
        {content}
      </SectionFrame>
    );
  }

  const getDoc = useCallback(() => docRef.current, []);
  const bridge: AiBridge | null = persistence.ai ? {
    doc,
    getDoc,
    commit: commitFromAi,
    undo,
    canUndo: history.length > 0,
    publish: () => publish(true),
    unpublish: () => unpublish(true),
    published: !!publishedAt,
    selectedFacetId: selectedId,
    conversation: persistence.ai,
    onUploaded: persistence.env.onUploaded as AiBridge["onUploaded"],
    openManual: () => setTab("facets"),
  } : null;

  function startResize(e: React.PointerEvent) {
    const startX = e.clientX, startW = panelWidth;
    const move = (ev: PointerEvent) => setPanelWidth(Math.min(680, Math.max(320, startW + ev.clientX - startX)));
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const have = new Set(doc.blocks.map((b) => b.type));
  const q = query.trim().toLowerCase();
  const pickerGroups: { key: string; title: string; defs: typeof blockDefinitions }[] = q
    ? [{ key: "found", title: "Matches", defs: blockDefinitions.filter((d) => `${d.label} ${d.description} ${d.type}`.toLowerCase().includes(q)) }].filter((g) => g.defs.length)
    : [
        { key: "suggested", title: "Suggested for you", defs: SUGGESTED_TYPES.filter((t) => !have.has(t)).flatMap((t) => blockDefinitions.filter((d) => d.type === t)) },
        ...(Object.keys(categoryLabels) as BlockCategory[]).map((c) => ({ key: c, title: categoryLabels[c], defs: blockDefinitions.filter((d) => d.category === c) })),
      ].filter((g) => g.defs.length);

  return (
    <EditorEnvProvider value={persistence.env}>
      <div className="flex h-dvh flex-col bg-muted/30">
        {/* Toolbar */}
        <header className="flex flex-wrap items-center gap-2 border-b bg-background px-3 py-2">
          <Link href={persistence.mode === "owner" ? "/dashboard" : "/"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> {persistence.mode === "owner" ? "Dashboard" : "Home"}</Link>
          <span className="mx-1 h-5 w-px bg-border" />
          {persistence.mode === "owner" && persistence.rename ? (
            <button type="button" onClick={() => setAddressDialog("edit")} title="Change the address" aria-label={`Address /p/${slug}. Change it`}
              className="group flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-sm font-semibold hover:bg-muted">
              <span className="truncate">/p/{slug}</span><Pencil size={13} className="shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
            </button>
          ) : <h1 className="truncate text-sm font-semibold">{heading}</h1>}
          <SaveBadge state={save} guest={persistence.mode === "guest"} />
          {history.length ? <Button size="sm" variant="ghost" onClick={() => setPublishMsg(undo().message)} aria-keyshortcuts="Control+Z Meta+Z" title={`Undo: ${history[history.length - 1].label} (Ctrl+Z, ?Z on a Mac)`}><Undo2 /> Undo</Button> : null}
          {future.length ? <Button size="sm" variant="ghost" onClick={() => setPublishMsg(redo().message)} aria-keyshortcuts="Control+Shift+Z Control+Y Meta+Shift+Z" title={`Redo: ${future[future.length - 1].label} (Ctrl+Shift+Z or Ctrl+Y, ??Z on a Mac)`}><Redo2 /> Redo</Button> : null}
          <div className="ml-auto flex items-center gap-1.5">
            <div className="hidden rounded-lg border p-0.5 md:flex" role="group" aria-label="Preview size">
              <Button size="sm" variant={device === "desktop" ? "secondary" : "ghost"} onClick={() => setDevice("desktop")} aria-pressed={device === "desktop"}><Monitor /> Desktop</Button>
              <Button size="sm" variant={device === "mobile" ? "secondary" : "ghost"} onClick={() => setDevice("mobile")} aria-pressed={device === "mobile"}><Smartphone /> Mobile</Button>
            </div>
            {persistence.mode === "owner" ? (
              <>
                {publishedAt && slug ? <Button size="sm" variant="outline" render={<a href={`/p/${slug}`} target="_blank" rel="noopener noreferrer" />} nativeButton={false}><ExternalLink /> View live</Button> : null}
                {publishedAt ? <Button size="sm" variant="ghost" onClick={() => unpublish()} disabled={publishing}>Unpublish</Button> : null}
                <Button size="sm" variant="accent" onClick={() => (publishedAt || !persistence.rename ? publish() : setAddressDialog("publish"))} disabled={publishing || !!error}>{publishing ? <PrismOrb /> : <Globe />}{publishedAt ? "Publish changes" : "Publish your Prism"}</Button>
              </>
            ) : (
              <Button size="sm" render={<Link href="/signup?from=guest" />} nativeButton={false}><Globe /> Sign up to publish your Prism</Button>
            )}
          </div>
        </header>
        {persistence.rename ? (
          <AddressDialog open={addressDialog !== null} mode={addressDialog ?? "edit"} current={slug} published={!!publishedAt} onClose={() => setAddressDialog(null)}
            onSubmit={async (next) => {
              const mode = addressDialog;
              if (next !== slugRef.current) {
                const saved = await persistence.rename!(next);
                slugRef.current = saved;
                setSlug(saved);
              }
              setAddressDialog(null);
              if (mode === "publish") await publish();
            }} />
        ) : null}
        {publishMsg || error ? (
          <div role="status" className={cn("flex items-center gap-2 border-b px-3 py-1.5 text-xs", error ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground")}>
            {error ? <AlertTriangle size={14} /> : <Check size={14} />}
            <span>{error ? `Not saved: ${error}` : publishMsg}</span>
            {!error && publishedAt && slug ? <a className="underline" href={`/p/${slug}`} target="_blank" rel="noopener noreferrer">/p/{slug}</a> : null}
          </div>
        ) : null}
        {regenNote ? (
          <div role={regenNote.tone === "error" ? "alert" : "status"} className={cn("flex items-start gap-2 border-b px-3 py-1.5 text-xs", regenNote.tone === "error" ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground")}>
            <span className="mt-0.5 shrink-0">{regenNote.tone === "error" ? <AlertTriangle size={14} /> : regenNote.tone === "ok" ? <Check size={14} /> : <Info size={14} />}</span>
            <span className="min-w-0 flex-1">{regenNote.text}</span>
            <button type="button" onClick={() => setRegenNote(null)} aria-label="Dismiss this message" className="shrink-0 rounded p-0.5 hover:bg-foreground/10"><X size={14} /></button>
          </div>
        ) : null}
        {/* Mobile switch */}
        <div className="flex border-b bg-background md:hidden" role="tablist">
          {(["edit", "preview"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={mobileView === v} onClick={() => setMobileView(v)} className={cn("flex-1 py-2 text-sm capitalize", mobileView === v && "border-b-2 border-primary font-semibold")}>{v}</button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Side panel */}
          {collapsed ? (
            <div className="hidden w-10 shrink-0 flex-col items-center gap-2 border-r bg-background py-2 md:flex">
              <Button size="icon-sm" variant="ghost" onClick={() => setCollapsed(false)} aria-label="Open the side panel" title="Open the side panel"><PanelLeftOpen /></Button>
            </div>
          ) : null}
          <aside style={{ ["--panel-w" as string]: `${panelWidth}px` }} className={cn("relative w-full shrink-0 flex-col border-r bg-background md:w-[var(--panel-w)]", collapsed ? "md:hidden" : "md:flex", mobileView === "edit" ? "flex" : "hidden")} aria-label="Prism Builder">
            <nav className="flex border-b" role="tablist" aria-label="Editor panels">
              {([["ai", Sparkles, "Prism AI"], ["facets", LayoutList, "Facets"], ["profile", User, "Profile"], ["theme", Palette, "Theme"]] as const).map(([id, Icon, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setAdding(false); }}
                  className={cn("flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm", tab === id ? "border-b-2 border-primary font-semibold" : "text-muted-foreground")}>
                  <Icon size={15} style={id === "ai" ? { color: "var(--spectrum-1)" } : undefined} /> {label}
                </button>
              ))}
              <button className="hidden px-2 text-muted-foreground hover:text-foreground md:block" onClick={() => setCollapsed(true)} aria-label="Collapse the side panel" title="Collapse the side panel"><PanelLeftClose size={16} /></button>
            </nav>
            <div role="separator" aria-orientation="vertical" aria-label="Resize the side panel" aria-valuenow={panelWidth} aria-valuemin={320} aria-valuemax={680} tabIndex={0} onPointerDown={startResize}
              onKeyDown={(e) => { if (e.key === "ArrowLeft") setPanelWidth((w) => Math.max(320, w - 24)); if (e.key === "ArrowRight") setPanelWidth((w) => Math.min(680, w + 24)); }}
              className="absolute -right-1 top-0 z-10 hidden h-full w-2 cursor-col-resize hover:bg-primary/20 md:block" />
            {tab === "ai" ? (
              <div className="min-h-0 flex-1">
                {/* The bridge's functions read docRef only inside the panel's event handlers; rendering uses bridge.doc. */}
                    {bridge ? <PrismAiPanel bridge={bridge} /> : (
                  <div className="space-y-3 p-4">
                    <h2 className="text-base font-semibold">Build your Prism with Prism AI</h2>
                    <p className="text-sm text-muted-foreground">Prism AI reads your résumé, asks about your work and fills your facets. It needs a free account so your files and conversation stay private to you. Your guest draft comes with you.</p>
                    <Button render={<Link href="/signup?from=guest" />} nativeButton={false}><Sparkles /> Create an account to use Prism AI</Button>
                  </div>
                )}
              </div>
            ) : null}
            <div className={cn("min-h-0 flex-1 overflow-y-auto p-3", tab === "ai" && "hidden")}>
              {tab === "facets" && !selected && !adding ? (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">Facets are the parts of your Prism. Drag to reorder (or focus a handle and use Space and the arrow keys). Click a facet to edit it.</p>
                  <SectionList blocks={doc.blocks} selectedId={selectedId} onSelect={setSelectedId} onChange={setBlocks} onDuplicate={duplicate} />
                  <Button variant="outline" className="w-full" onClick={() => setAdding(true)}><Plus /> Add facet</Button>
                </div>
              ) : null}
              {tab === "facets" && adding ? (
                <div className="space-y-4">
                  <Button variant="ghost" size="sm" onClick={() => { setAdding(false); setQuery(""); }}><ArrowLeft /> Back</Button>
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search, for example projects or contact" aria-label="Search facet types"
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm" />
                  {pickerGroups.length === 0 ? <p className="text-sm text-muted-foreground">Nothing matches &quot;{query.trim()}&quot;.</p> : null}
                  {pickerGroups.map(({ key, title, defs }) => (
                    <div key={key}>
                      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
                      <ul className="space-y-1.5">
                        {defs.map((d) => (
                          <li key={d.type}>
                            <button onClick={() => { addBlock(d.type); setQuery(""); }} className="w-full rounded-lg border bg-card px-3 py-2 text-left hover:border-primary">
                              <span className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium">{d.label}</span>
                                {have.has(d.type) ? <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">On your page</span> : null}
                              </span>
                              <span className="block text-xs text-muted-foreground">{d.description}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : null}
              {tab === "facets" && selected && !adding ? (
                <div className="space-y-4" key={selected.id}>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}><ArrowLeft /> All facets</Button>
                  <div>
                    <p className="text-xs text-muted-foreground">{getBlockDefinition(selected.type)?.label}</p>
                    <label htmlFor="block-title" className="mt-2 block text-xs font-medium">Facet heading</label>
                    <input id="block-title" value={selected.title} onChange={(e) => updateBlock(selected.id, { title: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm" placeholder="(no heading)" />
                  </div>
                  {selected.type === "repos" ? <GithubImport block={selected} onChange={(data) => updateBlock(selected.id, { data })} onImported={addGithubLink} /> : null}
                  {selected.type === "chart" ? <CsvImport block={selected} onChange={(data) => updateBlock(selected.id, { data })} /> : null}
                  {selected.type === "hero" ? <p className="rounded-md bg-muted p-2 text-xs">Name, headline, photo and links come from the Profile tab.</p> : null}
                  <DesignControls block={selected} profile={doc.profile} hero={selected.type === "hero"} onChange={(design) => commitDesign(selected.id, design, design === undefined ? "Reset design" : "Section design")} onLayout={(id) => setLayout(selected.id, id)} />
                  <FieldForm fields={getBlockDefinition(selected.type)?.fields ?? []} data={selected.data as Record<string, unknown>} onChange={(data) => updateBlock(selected.id, { data })} path={selected.id} />
                </div>
              ) : null}
              {tab === "profile" ? (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">Used by the hero and contact facets in every theme.</p>
                  <FieldForm fields={profileFields} data={doc.profile as unknown as Record<string, unknown>} onChange={(p) => setDoc((d) => ({ ...d, profile: p as unknown as Profile }))} path="profile" />
                </div>
              ) : null}
              {tab === "theme" ? (
                <div className="space-y-5">
                  <p className="text-xs text-muted-foreground">Themes change only the look. Your content and facet order stay exactly as they are.</p>
                  <div className="grid grid-cols-2 gap-2">
                    {themeIds.map((id) => (
                      <button key={id} onClick={() => commitLook({ ...docRef.current, theme: { ...docRef.current.theme, id } }, `Theme: ${themeMap[id].name}`)} aria-pressed={doc.theme.id === id}
                        className={cn("rounded-lg border p-2.5 text-left", doc.theme.id === id && "border-primary ring-1 ring-primary")}>
                        <span className="block text-sm font-semibold" style={{ fontFamily: themeMap[id].fonts.heading }}>{themeMap[id].name}</span>
                        <span className="block text-[11px] text-muted-foreground">{themeMap[id].description}</span>
                      </button>
                    ))}
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-medium">Mode</p>
                    <div className="flex gap-2">
                      {(["light", "dark"] as const).map((m) => <Button key={m} size="sm" variant={doc.theme.mode === m ? "secondary" : "outline"} aria-pressed={doc.theme.mode === m} onClick={() => commitLook({ ...docRef.current, theme: { ...docRef.current.theme, mode: m } }, `Mode: ${m}`)} className="capitalize">{m}</Button>)}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-medium">Accent colour</p>
                    <div className="flex flex-wrap gap-2">
                      {accentIds.map((a) => (
                        <button key={a} title={accents[a].label} aria-label={accents[a].label} aria-pressed={doc.theme.accent === a} onClick={() => commitLook({ ...docRef.current, theme: { ...docRef.current.theme, accent: a } }, `Accent: ${accents[a].label}`)}
                          className={cn("h-8 w-8 rounded-full border-2", doc.theme.accent === a ? "border-foreground" : "border-transparent")} style={{ background: accents[a].light }} />
                      ))}
                    </div>
                  </div>
                  <DirectionControls doc={doc} onApply={commitLook} />
                  {doc.isDemo ? (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <p>This Prism contains fictional sample content and shows a demo banner.</p>
                      <Button size="xs" variant="outline" className="mt-2" onClick={() => { if (confirm("Remove the demo banner? Only do this after replacing the sample content with your own.")) setDoc((d) => ({ ...d, isDemo: false })); }}>I replaced the sample content</Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </aside>

          {/* Live preview */}
          <section className={cn("min-w-0 flex-1 overflow-auto md:block", mobileView === "preview" ? "block" : "hidden")} aria-label="Live preview">
            <div className={cn("mx-auto my-0 bg-background shadow-sm md:my-4", device === "mobile" ? "max-w-[390px] overflow-hidden rounded-[1.5rem] border-[6px] border-neutral-800" : "max-w-none md:mx-4")}>
              <PortfolioRenderer doc={doc} resolver={resolver} device={device} footer renderSection={persistence.mode === "owner" ? renderSection : undefined} />
            </div>
          </section>
        </div>
      </div>
    </EditorEnvProvider>
  );
}

function SaveBadge({ state, guest }: { state: SaveState; guest: boolean }) {
  const where = guest ? "in this browser" : "";
  const text = state === "saved" ? `Saved ${where}` : state === "saving" ? "Saving…" : state === "dirty" ? "Unsaved changes" : "Save failed";
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px]", state === "error" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")} aria-live="polite">{text}</span>;
}

