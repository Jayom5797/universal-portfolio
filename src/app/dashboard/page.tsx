"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Pencil, PencilLine, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/site-header";
import { Onboarding } from "@/components/editor/onboarding";
import { backend } from "@/lib/backend";
import { clearGuestDraft, loadGuestDraft } from "@/lib/guest";
import { docFromPreset, presetMap } from "@/lib/presets";
import { createPortfolio, currentUser, deletePortfolio, listPortfolios, validateSlug, type PortfolioSummary } from "@/lib/portfolios";
import type { PortfolioDoc } from "@/lib/schema";

function slugFrom(text: string) {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: string; email: string; name?: string } | null | undefined>(undefined);
  const [items, setItems] = useState<PortfolioSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState<null | "choose" | "ai" | "manual">(null);
  const [busy, setBusy] = useState(false);
  const [slug, setSlug] = useState("");
  const [guest, setGuest] = useState<PortfolioDoc | null>(null);

  const refresh = useCallback(async () => {
    try { setItems(await listPortfolios()); } catch (e) { setError(e instanceof Error ? e.message : "Could not load portfolios."); }
  }, []);

  useEffect(() => {
    currentUser().then((u) => {
      if (!u) { router.replace("/signin"); return; }
      setUser(u);
      setSlug(slugFrom(u.name || u.email.split("@")[0]));
      setGuest(loadGuestDraft());
      if (new URLSearchParams(window.location.search).get("start") === "ai") setCreating("ai");
      void refresh();
    }).catch(() => router.replace("/signin"));
  }, [router, refresh]);

  async function create(doc: PortfolioDoc, fromGuest = false, withAi = false) {
    setError(null);
    const s = validateSlug(slug);
    if (!s.ok) return setError(`Address: ${s.error}`);
    setBusy(true);
    try {
      const id = await createPortfolio(s.slug, doc);
      if (fromGuest) clearGuestDraft();
      router.push(`/edit/${id}${withAi ? "?ai=1" : ""}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the portfolio."); setBusy(false); }
  }

  async function remove(p: PortfolioSummary) {
    if (!confirm(`Delete "${p.title || p.slug}"? This removes the draft and takes the Prism Profile /p/${p.slug} offline. It cannot be undone.`)) return;
    try { await deletePortfolio(p.id); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
  }

  if (user === undefined) return <p className="p-8 text-sm text-muted-foreground">Checking sign-in…</p>;

  const slugField = (
    <div className="space-y-1 rounded-lg border bg-card p-3">
      <label htmlFor="slug" className="text-sm font-medium">3 · Prism Profile address</label>
      <div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/p/</span><Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} aria-describedby="slug-help" /></div>
      <p id="slug-help" className="text-xs text-muted-foreground">3 to 40 lowercase letters, numbers or hyphens. Nothing is public until you publish your Prism.</p>
    </div>
  );

  return (
    <div className="min-h-dvh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Logo />
          <span className="ml-auto hidden text-sm text-muted-foreground sm:block">{user?.email}</span>
          <Button size="sm" variant="ghost" onClick={async () => { await backend().auth.signOut(); router.replace("/"); }}>Sign out</Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {guest ? (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-primary/40 bg-accent p-4 text-sm">
            <Upload size={18} />
            <span className="flex-1">You have a guest Prism in this browser ({presetMap[guest.presetId]?.name ?? "portfolio"}, {guest.blocks.length} facets). Import it into your account with the address below.</span>
            <Input className="w-44" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} aria-label="Address for imported draft" />
            <Button size="sm" disabled={busy} onClick={() => create(guest, true)}>{busy ? <Loader2 className="animate-spin" /> : null}Import draft</Button>
            <Button size="sm" variant="ghost" onClick={() => { if (confirm("Discard the guest draft from this browser?")) { clearGuestDraft(); setGuest(null); } }}>Discard</Button>
          </div>
        ) : null}
        {error ? <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Your Prism Portfolios</h1>
          {!creating ? <Button onClick={() => setCreating("choose")}><Plus /> New Prism Portfolio</Button> : null}
        </div>
        {creating === "choose" ? (
          <div className="mb-8 grid gap-3 sm:grid-cols-2">
            <button onClick={() => setCreating("ai")} className="spectrum-border rounded-xl p-5 text-left">
              <Sparkles size={20} style={{ color: "var(--spectrum-1)" }} />
              <p className="mt-2 font-semibold">Build with Prism AI</p>
              <p className="mt-1 text-sm text-muted-foreground">Upload your résumé or just talk. Prism AI asks about your work, picks a template and builds the draft while you watch.</p>
            </button>
            <button onClick={() => setCreating("manual")} className="rounded-xl border bg-background p-5 text-left hover:border-primary">
              <PencilLine size={20} />
              <p className="mt-2 font-semibold">Build Manually</p>
              <p className="mt-1 text-sm text-muted-foreground">Choose a Prism Template and theme, then fill each facet yourself in Prism Builder.</p>
            </button>
            <Button variant="ghost" className="justify-self-start" onClick={() => setCreating(null)}>Cancel</Button>
          </div>
        ) : null}
        {creating === "ai" ? (
          <form className="mb-8 space-y-3 rounded-xl border bg-background p-5" onSubmit={(e) => { e.preventDefault(); void create(docFromPreset("blank", false), false, true); }}>
            <p className="flex items-center gap-2 font-semibold"><Sparkles size={18} style={{ color: "var(--spectrum-1)" }} /> Build with Prism AI</p>
            <p className="text-sm text-muted-foreground">Pick your Prism Profile address. Prism AI opens next; you can switch to manual editing at any time.</p>
            <div className="space-y-1">
              <label htmlFor="slug-ai" className="text-sm font-medium">Prism Profile address</label>
              <div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/p/</span><Input id="slug-ai" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} /></div>
              <p className="text-xs text-muted-foreground">Nothing is public until you publish your Prism.</p>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Start with Prism AI</Button>
              <Button type="button" variant="ghost" onClick={() => setCreating("choose")}>Back</Button>
            </div>
          </form>
        ) : null}
        {creating === "manual" ? (
          <div className="mb-8 rounded-xl border bg-background p-5">
            <Onboarding submitLabel={busy ? "Creating…" : "Create and open Prism Builder"} busy={busy} extra={slugField}
              onDone={(c) => create(docFromPreset(c.presetId, c.withDemo, { ...presetMap[c.presetId].theme, id: c.themeId }))} />
            <Button variant="ghost" className="mt-2" onClick={() => setCreating("choose")}>Back</Button>
          </div>
        ) : null}
        {items === null ? <p className="text-sm text-muted-foreground">Loading…</p> : items.length === 0 && !creating ? (
          <div className="rounded-xl border border-dashed bg-background p-10 text-center">
            <p className="font-medium">No Prism Portfolios yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">Build your Prism from a Prism Template, or import your guest draft above.</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {items.map((p) => (
              <li key={p.id} className="rounded-xl border bg-background p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.title || p.slug}</p>
                    <p className="text-xs text-muted-foreground">/p/{p.slug} · edited {new Date(p.updated_at).toLocaleString()}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${p.published_at ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>{p.published_at ? "Published" : "Draft only"}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" render={<Link href={`/edit/${p.id}`} />} nativeButton={false}><Pencil /> Edit</Button>
                  {p.published_at ? <Button size="sm" variant="outline" render={<a href={`/p/${p.slug}`} target="_blank" rel="noopener noreferrer" />} nativeButton={false}><ExternalLink /> View live</Button> : null}
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => remove(p)} aria-label={`Delete ${p.title || p.slug}`}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading…</p>}><Dashboard /></Suspense>;
}
