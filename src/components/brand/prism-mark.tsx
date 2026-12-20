import Image from "next/image";

/** The Prism P mark, from the owner's logo file (public/brand/prism-mark.png). Decorative: the word Prism sits next to it. */
export function PrismMark({ size = 28, className }: { size?: number; className?: string }) {
  return <Image src="/brand/prism-mark.png" alt="" aria-hidden="true" width={size} height={size} className={className} priority={size >= 40} />;
}

/**
 * Logo lockup: the P mark and the PRISM letters from the logo file.
 * The letters are near-black in the file. `tone="dark"` turns them white for dark surfaces.
 */
export function PrismWordmark({ size = 28, tone = "light", className }: { size?: number; tone?: "light" | "dark"; className?: string }) {
  const h = Math.max(10, Math.round(size * 0.42));
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <PrismMark size={size} />
      <Image src="/brand/prism-wordmark.png" alt="Prism" width={Math.round(h * 6.25)} height={h} className={tone === "dark" ? "brightness-0 invert" : undefined} />
    </span>
  );
}
