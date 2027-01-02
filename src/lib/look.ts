import type { BlockDesign, PortfolioDoc, ThemeSettings } from "@/lib/schema";
/** What a design change touches: the theme (with its direction and motion), the profession, and each section's design. Never a word of content. */
export type Look = { theme: ThemeSettings; profession: string | undefined; designs: Record<string, BlockDesign | undefined> };
export const lookOf = (d: PortfolioDoc): Look => ({ theme: d.theme, profession: d.profession, designs: Object.fromEntries(d.blocks.map((b) => [b.id, b.design])) });
/** The document with a look laid over it. A section that has since been deleted is skipped; text typed since is kept. */
export function withLook(d: PortfolioDoc, look: Look): PortfolioDoc {
  const { profession: _p, ...rest } = d;
  void _p;
  return {
    ...rest,
    theme: look.theme,
    ...(look.profession ? { profession: look.profession } : {}),
    blocks: d.blocks.map((b) => {
      if (!Object.hasOwn(look.designs, b.id)) return b;
      const { design: _d, ...others } = b;
      void _d;
      return look.designs[b.id] ? { ...others, design: look.designs[b.id] } : others;
    }),
  };
}
