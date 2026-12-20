"use client";

import Link from "next/link";
import { LoadingState } from "@/components/ui/prism-orb";
import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Builder, type Persistence } from "@/components/editor/builder";
import { currentUser, getPortfolio, loadConversation, publishPortfolio, recordAsset, saveConversation, saveDraft, unpublishPortfolio } from "@/lib/portfolios";
import type { PortfolioDoc } from "@/lib/schema";

export default function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [state, setState] = useState<{ doc: PortfolioDoc; slug: string; publishedAt: string | null; startWithAi: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const user = await currentUser().catch(() => null);
      if (!user) { router.replace("/signin"); return; }
      try {
        const p = await getPortfolio(id);
        if (!p) { setError("This portfolio does not exist, or it belongs to another account."); return; }
        setState({ doc: p.doc, slug: p.row.slug, publishedAt: p.publishedAt, startWithAi: new URLSearchParams(window.location.search).get("ai") === "1" });
      } catch (e) { setError(e instanceof Error ? e.message : "Could not load the portfolio."); }
    })();
  }, [id, router]);

  const persistence = useMemo<Persistence | null>(() => state && ({
    mode: "owner",
    slug: state.slug,
    publishedAt: state.publishedAt,
    save: (doc) => saveDraft(id, doc),
    publish: (doc) => publishPortfolio(id, state.slug, doc),
    unpublish: () => unpublishPortfolio(id),
    env: { canUpload: true, onUploaded: (ref, kind) => recordAsset(ref, kind) },
    ai: { load: () => loadConversation(id), save: (m) => saveConversation(id, m) },
    initialTab: state.startWithAi ? "ai" : undefined,
  }), [id, state]);

  if (error) return <div className="p-8 text-sm"><p role="alert">{error}</p><Link className="mt-3 inline-block underline" href="/dashboard">Back to dashboard</Link></div>;
  if (!state || !persistence) return <LoadingState label="Loading portfolio" />;
  return <Builder initial={state.doc} persistence={persistence} heading={`/p/${state.slug}`} />;
}
