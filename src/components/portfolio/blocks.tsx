"use client";
import type { ReactNode } from "react";
import { PageCtx, type D, type RenderProps } from "@/components/portfolio/parts";
import { VariantSection } from "@/components/portfolio/variants";
import type { Block, Profile, ThemeSettings } from "@/lib/schema";

/**
 * The section renderers, by section type. Every section is drawn by VariantSection, which picks one of the section's
 * layouts (see variants.tsx). The first layout of each section is the one it always had, so a portfolio that names no
 * layout looks exactly as before.
 */
const SECTION_TYPES = [
  "hero", "about", "text", "skills", "projects", "caseStudy", "experience", "education", "achievements", "repos", "equipment",
  "model3d", "gallery", "document", "chart", "publications", "resources", "testimonials", "links", "contact",
] as const;
const renderers: Record<string, (p: RenderProps) => ReactNode> = Object.fromEntries(
  SECTION_TYPES.map((section) => [section, function SectionRenderer(p: RenderProps) { return <VariantSection section={section} {...p} />; }]),
);

export function BlockView({ block, profile, theme }: { block: Block; profile: Profile; theme: ThemeSettings }) {
  const R = renderers[block.type];
  if (!R) return null;
  return (
    <PageCtx.Provider value={{ theme, profile }}>
      <R block={block} data={block.data as D} profile={profile} />
    </PageCtx.Provider>
  );
}
