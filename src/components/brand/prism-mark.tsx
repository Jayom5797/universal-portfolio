import { useId } from "react";

/**
 * The Prism mark: a triangular prism with a white beam entering on the left and a narrow
 * spectral fan leaving on the right. Works on light and dark backgrounds.
 */
export function PrismMark({ size = 28, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`f-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a2a3d" />
          <stop offset="1" stopColor="#0d0d14" />
        </linearGradient>
        <linearGradient id={`s-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7c5cff" />
          <stop offset=".4" stopColor="#3b82f6" />
          <stop offset=".72" stopColor="#14b8c6" />
          <stop offset="1" stopColor="#f2a93b" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#f-${id})`} />
      <path d="M2 17.2 L12.6 15.6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".9" />
      <path d="M17.4 13.8 L30 9.5 L30 19.5 L17.6 16.2 Z" fill={`url(#s-${id})`} opacity=".95" />
      <path d="M16 6.5 L24 24.5 H8 Z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M16 6.5 L24 24.5 H8 Z" fill="#fff" opacity=".08" />
    </svg>
  );
}

/** Logo lockup: the mark and the word Prism. */
export function PrismWordmark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className ?? ""}`}>
      <PrismMark size={size} />
      <span className="text-[1.05rem]">Prism</span>
    </span>
  );
}
