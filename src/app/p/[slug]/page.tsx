import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PortfolioRenderer } from "@/components/portfolio/portfolio-renderer";
import { collectAssetKeys, isUploadedKey, parseDoc } from "@/lib/doc";
import { slugSchema } from "@/lib/schema";
import { anonClient } from "@/lib/server/backend";
import { signedGetUrl } from "@/lib/server/s3";

export const dynamic = "force-dynamic";

/** Reads only the published snapshot table. Drafts are never queried here. */
const getPublished = cache(async (slug: string) => {
  const s = slugSchema.safeParse(slug);
  if (!s.success) return null;
  const { data, error } = await anonClient().from("published_portfolios").select("snapshot, published_at").eq("slug", s.data).maybeSingle();
  if (error || !data) return null;
  const parsed = parseDoc((data as { snapshot: unknown }).snapshot);
  return parsed.ok ? parsed.doc : null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = await getPublished((await params).slug);
  if (!doc) return { title: "Prism Profile not found" };
  const title = doc.profile.name || "Portfolio";
  const description = doc.profile.headline || doc.profile.bio.slice(0, 160);
  return { title: { absolute: `${title}${doc.profile.headline ? ` · ${doc.profile.headline}` : ""} · Prism Profile` }, description, openGraph: { title, description, type: "profile" } };
}

export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const doc = await getPublished((await params).slug);
  if (!doc) notFound();
  const signed: Record<string, string> = {};
  await Promise.all(collectAssetKeys(doc).filter(isUploadedKey).map(async (k) => { signed[k] = await signedGetUrl(k, 6 * 3600).catch(() => ""); }));
  return <PortfolioRenderer doc={doc} signedUrls={signed} footer />;
}
