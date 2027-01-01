"use client";

import Link from "next/link";
import { LoadingState, PrismOrb } from "@/components/ui/prism-orb";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pencil, PencilLine, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site-header";
import { Onboarding } from "@/components/editor/onboarding";
import { signOut } from "@/lib/auth-client";
import { clearGuestDraft, loadGuestDraft } from "@/lib/guest";
import { docFromPreset, presetMap } from "@/lib/presets";
import { createPortfolio, currentUser, deletePortfolio, listPortfolios, type PortfolioSummary } from "@/lib/portfolios";
import type { PortfolioDoc } from "@/lib/schema";

type Me = { id: string; email: string; name?: string };

/** The text a first address is made from: the person's name, or the first part of their email. */
const baseFor = (u: Me) => (u.name?.trim() || u.email.split("@")[0]);

function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<Me | null | undefined>(undefined);
  const [items, setItems] = useState<PortfolioSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState<null | "choose" | "manual">(null);
  const [busy, setBusy] = useState(false);
  const [guest, setGuest] = useState<PortfolioDoc | null>(null);
  // Coming straight from sign-up with "Build with Prism AI": the Prism is created once, then the editor opens.
  const autoStarted = useRef(false);

  const refresh = useCallback(async () => {
    try { setItems(await listPortfolios()); } catch (e) { setError(e instanceof Error ? e.message : "Could not load portfolios."); }
  }, []);

  /** Creates the portfolio at an address the server picks (changeable before publishing) and opens it. */
  const create = useCallback(async (me: Me, doc: PortfolioDoc, opts: { fromGuest?: boolean; withAi?: boolean } = {}) => {
    setError(null);
    setBusy(true);
    try {
      const { id } = await createPortfolio(null, doc, baseFor(me));
      if (opts.fromGuest) clearGuestDraft();
      router.push(`/edit/${id}${opts.withAi ? "?ai=1" : ""}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the portfolio."); setBusy(false); }
  }, [router]);

  useEffect(() => {
    currentUser().then((u) => {
      if (!u) { router.replace("/signin"); return; }
      setUser(u);
      setGuest(loadGuestDraft());
      void refresh();
      if (new URLSearchParams(window.location.search).get("start") === "ai" && !autoStarted.current) {
        autoStarted.current = true;
        // Drop the flag first, so a reload cannot start a second Prism.
        window.history.replaceState(null, "", "/dashboard");
        void create(u, docFromPreset("blank", false), { withAi: true });
      }
    }).catch(() => router.replace("/signin"));
  }, [router, refresh, create]);

  async function remove(p: PortfolioSummary) {
    if (!confirm(`Delete "${p.title || p.slug}"? This removes the draft and takes the Prism Profile /p/${p.slug} offline. It cannot be undone.`)) return;
    try { await deletePortfolio(p.id); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
  }

  if (user === undefined) return <p className="p-8 text-sm text-muted-foreground">Checking sign-in…</p>;

  return (
    <div className="min-h-dvh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Logo />
          <span className="ml-auto hidden text-sm text-muted-foreground sm:block">{user?.email}</span>
          <Button size="sm" variant="ghost" onClick={async () => { await signOut().catch(() => {}); router.replace("/"); }}>Sign out</Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {guest && user ? (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-primary/40 bg-accent p-4 text-sm">
            <Upload size={18} />
            <span className="flex-1">You have a guest Prism in this browser ({presetMap[guest.presetId]?.name ?? "portfolio"}, {guest.blocks.length} facets). Import it into your account. You can change its address before you publish.</span>
            <Button size="sm" disabled={busy} onClick={() => create(user, guest, { fromGuest: true })}>{busy ? <PrismOrb /> : null}Import draft</Button>
            <Button size="sm" variant="ghost" onClick={() => { if (confirm("Discard the guest draft from this browser?")) { clearGuestDraft(); setGuest(null); } }}>Discard</Button>
          </div>
        ) : null}
        {error ? <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
        {busy && !creating && !guest ? (
          <div className="mb-8 flex items-center gap-3 rounded-xl border bg-background p-5 text-sm" role="status"><PrismOrb /> Setting up your Prism…</div>
        ) : null}
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Your Prism Portfolios</h1>
          {!creating ? <Button onClick={() => setCreating("choose")} disabled={busy}><Plus /> New Prism Portfolio</Button> : null}
        </div>
        {creating === "choose" && user ? (
          <div className="mb-8 grid gap-3 sm:grid-cols-2">
            <button disabled={busy} onClick={() => create(user, docFromPreset("blank", false), { withAi: true })} className="spectrum-border rounded-xl p-5 text-left disabled:opacity-60">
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
        {creating === "manual" && user ? (
          <div className="mb-8 rounded-xl border bg-background p-5">
            <Onboarding submitLabel={busy ? "Creating…" : "Create and open Prism Builder"} busy={busy}
              onDone={(c) => create(user, docFromPreset(c.presetId, c.withDemo, { ...presetMap[c.presetId].theme, id: c.themeId }))} />
            <Button variant="ghost" className="mt-2" onClick={() => setCreating("choose")}>Back</Button>
          </div>
        ) : null}
        {items === null ? <LoadingState /> : items.length === 0 && !creating ? (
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
  return <Suspense fallback={<LoadingState />}><Dashboard /></Suspense>;
}
