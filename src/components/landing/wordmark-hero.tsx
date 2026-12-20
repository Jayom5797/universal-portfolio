/**
 * Hero wordmark in the Tigranz style: one word, every letter in a different material.
 * P is the owner's logo mark. R is an extruded block, I is pixel bars, S is a ribbon, M is a glossy tube.
 * Each letter drifts on its own beat when motion is allowed.
 */
const pixels: { x: number; y: number; dim?: boolean }[] = [
  { x: 0, y: 0 }, { x: 38, y: 0 }, { x: 76, y: 0, dim: true },
  { x: 38, y: 38 }, { x: 38, y: 76 }, { x: 38, y: 114 }, { x: 38, y: 152 },
  { x: 0, y: 190, dim: true }, { x: 38, y: 190 }, { x: 76, y: 190 },
];

export function WordmarkHero({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -115 1000 539" role="img" aria-label="Prism" className={className} style={{ overflow: "visible" }}>
      <defs>
        <path id="wm-r" fillRule="evenodd" d="M0 0 H95 Q150 0 150 52 V68 Q150 105 118 114 L158 210 H108 L72 120 H44 V210 H0 Z M44 38 H88 Q106 38 106 56 V66 Q106 82 88 82 H44 Z" />
        <linearGradient id="wm-r-face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7aa0ff" />
          <stop offset="1" stopColor="#2a62f0" />
        </linearGradient>
      </defs>

      {/* P: the logo mark */}
      <g className="wm-letter" style={{ ["--i" as string]: 0 }}>
        <image href="/brand/prism-p.png" x="0" y="26" width="200" height="254" />
      </g>

      {/* R: extruded block */}
      <g className="wm-letter" style={{ ["--i" as string]: 1 }} transform="translate(236 50)">
        {Array.from({ length: 16 }, (_, k) => 16 - k).map((n) => (
          <use key={n} href="#wm-r" x={n} y={n} fill="#183a9c" />
        ))}
        <use href="#wm-r" fill="url(#wm-r-face)" />
      </g>

      {/* I: pixel bars */}
      <g className="wm-letter" style={{ ["--i" as string]: 2 }} transform="translate(468 46)">
        {pixels.map((p) => <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width="32" height="32" rx="2" fill={p.dim ? "#6b5018" : "#ffb52e"} />)}
      </g>

      {/* S: ribbon */}
      <g className="wm-letter" style={{ ["--i" as string]: 3 }} transform="translate(612 52)">
        <path d="M130 34 C62 -8 -6 32 22 86 C48 134 136 108 136 162 C136 216 42 226 -2 186" fill="none" stroke="#0b7a6f" strokeWidth="40" strokeLinecap="round" transform="translate(5 8)" />
        <path d="M130 34 C62 -8 -6 32 22 86 C48 134 136 108 136 162 C136 216 42 226 -2 186" fill="none" stroke="#19d3c0" strokeWidth="40" strokeLinecap="round" />
        <path d="M128 28 C64 -10 0 30 24 80" fill="none" stroke="#b9fff6" strokeWidth="8" strokeLinecap="round" opacity=".85" />
      </g>

      {/* M: glossy tube */}
      <g className="wm-letter" style={{ ["--i" as string]: 4 }} transform="translate(786 48)">
        <path d="M24 212 V40 Q24 10 48 28 L102 108 L156 28 Q180 10 180 40 V212" fill="none" stroke="#3b25b8" strokeWidth="46" strokeLinecap="round" strokeLinejoin="round" transform="translate(5 9)" />
        <path d="M24 212 V40 Q24 10 48 28 L102 108 L156 28 Q180 10 180 40 V212" fill="none" stroke="#7c5cff" strokeWidth="46" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 200 V44 M44 14 L100 96" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".6" />
      </g>
    </svg>
  );
}
