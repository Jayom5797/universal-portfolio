/**
 * Ticker row, same structure as the reference: [entry that swaps between two words] star [static entry] star, repeated.
 * Edit the text and colors here. A `swap` entry cross-fades between its words; a one-word entry stays put.
 */
type Entry = { words: { text: string; color: string }[] };
const entries: Entry[] = [
  { words: [{ text: "prism", color: "#ffb52e" }, { text: "portfolio", color: "#a08cff" }] },
  { words: [{ text: "one page, one link", color: "#ffffff" }] },
];
const REPEAT = 3;

function Star() {
  return (
    <svg width="18" height="18" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0 text-white">
      <path d="M7 0 L8.6 5.4 L14 7 L8.6 8.6 L7 14 L5.4 8.6 L0 7 L5.4 5.4 Z" fill="currentColor" />
    </svg>
  );
}

function Item({ entry }: { entry: Entry }) {
  const swap = entry.words.length > 1;
  return (
    <li className={`font-[family-name:var(--font-grotesk)] text-2xl font-semibold lowercase tracking-tight ${swap ? "tick-swap" : ""}`}>
      {entry.words.map((w, i) => (
        <span key={w.text} style={{ color: w.color }} aria-hidden={i > 0 || undefined}>{w.text}</span>
      ))}
    </li>
  );
}

/** Measured from the reference: 1px #222 top border, 10px padding, 40px between entries, 70px rows. The second copy is hidden from screen readers. */
export function Ticker() {
  const row = (hidden: boolean) => (
    <ul className="flex h-[70px] shrink-0 items-center gap-10 pr-10" aria-hidden={hidden || undefined}>
      {Array.from({ length: REPEAT }).flatMap((_, r) =>
        entries.flatMap((e, i) => [
          <Item key={`${r}-${i}`} entry={e} />,
          <li key={`${r}-${i}-s`} className="flex items-center"><Star /></li>,
        ]),
      )}
    </ul>
  );
  return (
    <div className="ticker" role="region" aria-label="About Prism">
      <div className="ticker-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
