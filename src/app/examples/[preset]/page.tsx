import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PortfolioRenderer } from "@/components/portfolio/portfolio-renderer";
import { docFromPreset, presetMap, presets } from "@/lib/presets";

export function generateStaticParams() {
  return presets.filter((p) => p.id !== "blank").map((p) => ({ preset: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ preset: string }> }): Promise<Metadata> {
  const p = presetMap[(await params).preset];
  return { title: p ? `${p.name} example` : "Example" };
}

export default async function ExamplePage({ params }: { params: Promise<{ preset: string }> }) {
  const { preset } = await params;
  const p = presetMap[preset];
  if (!p || p.id === "blank") notFound();
  const doc = docFromPreset(p.id, true);
  return (
    <div>
      <div className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b bg-background/95 px-4 py-2 text-sm backdrop-blur">
        <Link href="/#templates" className="text-muted-foreground hover:text-foreground">← Prism Templates</Link>
        <span className="font-medium">Example Prism Profile: {p.name}</span>
        <Link href={`/editor?preset=${p.id}`} className="ml-auto rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">Build your Prism from this template</Link>
      </div>
      <PortfolioRenderer doc={doc} footer />
    </div>
  );
}
