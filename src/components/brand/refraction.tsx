/** Hero illustration: a single white beam enters a glass prism and leaves as a narrow, controlled spectrum. */
export function Refraction({ className }: { className?: string }) {
  const rays = [
    { color: "#7c5cff", y: 132 },
    { color: "#3b82f6", y: 168 },
    { color: "#14b8c6", y: 204 },
    { color: "#f2a93b", y: 240 },
  ];
  return (
    <svg viewBox="0 0 520 360" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="beam-in" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".9" />
        </linearGradient>
        {rays.map((r, i) => (
          <linearGradient key={i} id={`ray-${i}`} x1="0" x2="1">
            <stop offset="0" stopColor={r.color} stopOpacity=".95" />
            <stop offset="1" stopColor={r.color} stopOpacity="0" />
          </linearGradient>
        ))}
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".14" />
          <stop offset="1" stopColor="#fff" stopOpacity=".03" />
        </linearGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      {/* outgoing spectrum: a blurred glow under crisp rays */}
      <g filter="url(#soft)" opacity=".55">
        {rays.map((r, i) => <path key={i} d={`M300 ${176 + i * 4} L520 ${r.y - 10} L520 ${r.y + 22} Z`} fill={`url(#ray-${i})`} />)}
      </g>
      {rays.map((r, i) => <path key={i} d={`M300 ${177 + i * 4} L520 ${r.y}`} stroke={`url(#ray-${i})`} strokeWidth="2.2" fill="none" />)}
      {/* incoming beam */}
      <path d="M0 212 L232 186" stroke="url(#beam-in)" strokeWidth="2.4" />
      {/* the prism */}
      <path d="M262 70 L352 262 H172 Z" fill="url(#glass)" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M262 70 L240 262" stroke="#fff" strokeOpacity=".12" strokeWidth="1" />
      {/* light inside the glass */}
      <path d="M232 186 L300 180" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" />
    </svg>
  );
}
