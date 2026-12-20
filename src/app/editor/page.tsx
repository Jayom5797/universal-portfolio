"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Builder, type Persistence } from "@/components/editor/builder";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Onboarding } from "@/components/editor/onboarding";
import { SiteHeader } from "@/components/site-header";
import { clearGuestDraft, loadGuestDraft, saveGuestDraft } from "@/lib/guest";
import { docFromPreset, presetMap } from "@/lib/presets";
import type { PortfolioDoc } from "@/lib/schema";
import { themeMap } from "@/lib/themes";

function GuestEditor() {
  const params = useSearchParams();
  const wanted = params.get("preset");
  const [doc, setDoc] = useState<PortfolioDoc | null | undefined>(undefined);
  useEffect(() => {
    const existing = loadGuestDraft();
    // localStorage exists only in the browser, so the draft is read after mount (avoids a hydration mismatch).
    // A fresh template choice from the gallery starts onboarding; otherwise resume the saved draft.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDoc(wanted && existing && existing.presetId !== wanted ? null : existing);
  }, [wanted]);

  const persistence = useMemo<Persistence>(() => ({ mode: "guest", save: async (d) => saveGuestDraft(d), env: { canUpload: false } }), []);

  if (doc === undefined) return <p className="p-8 text-sm text-muted-foreground">Loading…</p>;
  if (!doc) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <h1 className="text-3xl font-semibold tracking-tight">Build your Prism</h1>
          <p className="mt-2 text-sm text-muted-foreground">No account needed: Prism Builder keeps your draft in this browser. Create an account when you want to upload your own files and publish your Prism.</p>
          <Link href="/signup?from=ai" className="spectrum-border mt-6 flex items-start gap-3 rounded-xl p-4">
            <Sparkles size={20} className="mt-0.5 shrink-0" style={{ color: "var(--spectrum-1)" }} />
            <span><span className="block font-semibold">Build with Prism AI</span><span className="block text-sm text-muted-foreground">Upload your résumé or just talk; Prism AI builds the draft. Needs a free account.</span></span>
          </Link>
          <p className="mt-6 text-sm font-semibold">Or build manually</p>
          <div className="mt-3">
            <Onboarding initialPreset={wanted ?? undefined} submitLabel="Open Prism Builder" onDone={(c) => {
              const d = docFromPreset(c.presetId, c.withDemo, { ...presetMap[c.presetId].theme, id: c.themeId });
              saveGuestDraft(d);
              setDoc(d);
            }} />
          </div>
          {loadGuestDraft() ? (
            <p className="mt-6 text-xs text-muted-foreground">
              You have a saved guest Prism. <button className="underline" onClick={() => setDoc(loadGuestDraft())}>Resume it</button> or{" "}
              <button className="underline" onClick={() => { if (confirm("Discard the saved guest draft?")) { clearGuestDraft(); setDoc(null); } }}>discard it</button>.
            </p>
          ) : null}
        </main>
      </div>
    );
  }
  return <Builder initial={doc} persistence={persistence} heading={`Prism Builder · guest draft · ${presetMap[doc.presetId]?.name ?? "Prism Portfolio"}`} />;
}

export default function EditorPage() {
  return <Suspense fallback={<p className="p-8 text-sm text-muted-foreground">Loading…</p>}><GuestEditor /></Suspense>;
}
