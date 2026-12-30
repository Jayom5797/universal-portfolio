"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrismOrb } from "@/components/ui/prism-orb";
import type { RegenCapability } from "@/lib/ai/regenerate";
import { DETAILS_MAX, LENGTHS, LENGTH_LABEL, TONES, TONE_LABEL, type Length, type Tone } from "@/lib/ai/section-skills";
import { cn } from "@/lib/utils";

export interface RegenRequest { details: string; tone: Tone; length: Length; text: boolean; design: boolean; wishes: string }

/**
 * The editor preview draws every section inside a rounded box with a Regenerate button in its corner. The button
 * opens a small panel where the person can add their own details and choose a tone and a length.
 * The box ignores the pointer, so the preview underneath can still be clicked. Public pages never use this.
 */
export function SectionFrame({ name, cap, busy, locked, steps, hasDesign, onRegenerate, onCancel, onExplain, children }: {
  name: string;
  cap: RegenCapability;
  /** This section is being regenerated now. */
  busy: boolean;
  /** Another section is being regenerated, so this button waits. */
  locked: boolean;
  /** The steps the server has reported so far while this section is regenerated; the last one is running. */
  steps: string[];
  /** The section already has a design, so it is not redesigned unless the person asks. */
  hasDesign: boolean;
  /** Stops a running request. */
  onCancel: () => void;
  /** Runs the request. Resolves true when the section changed, so the details can be cleared. */
  onRegenerate: (request: RegenRequest) => Promise<boolean>;
  onExplain: (text: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState("");
  const [tone, setTone] = useState<Tone>("professional");
  const [length, setLength] = useState<Length>("same");
  const [doText, setDoText] = useState(true);
  const [doDesign, setDoDesign] = useState(!hasDesign);
  const [wishes, setWishes] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const id = useId();


  const inactive = busy || locked;
  const hint = busy ? "Prism AI is rewriting this section" : locked ? "Wait until the other section has finished" : "Choose how Prism AI should write and design this section";

  // Move focus into the panel when it opens; close on Escape (focus goes back to the button) or a click outside.
  useEffect(() => {
    if (!open) return;
    (field.current ?? first.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (tools.current && !tools.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const typed = details.trim().length > 0;
  const designOn = doDesign || !cap.usable;
  const textOn = cap.usable && doText && (!cap.needsDetails || typed);
  const showStyle = cap.usable && doText && cap.create !== "skills";
  const canSubmit = !busy && (textOn || designOn);
  const whatItDoes = typed
    ? (cap.doesWith ?? "Details cannot be used here.")
    : (cap.doesWithout ?? "Nothing to reword yet. Describe what this section should say.");

  async function submit() {
    if (!canSubmit) return;
    setOpen(false);
    const changed = await onRegenerate({ details: details.trim(), tone, length, text: textOn, design: designOn, wishes: wishes.trim() });
    if (changed) { setDetails(""); setWishes(""); }
  }

  return (
    <div className="pf-frame" aria-busy={busy}>
      {children}
      {busy ? <span aria-hidden="true" className="pf-frame-shimmer" /> : null}
      <span aria-hidden="true" className="pf-frame-box" />
      {/* An open panel is lifted above the buttons of the sections after it, which would otherwise paint over it. */}
      <div className="pf-frame-tools" ref={tools} style={open ? { zIndex: 40 } : undefined}>
        <button
          ref={trigger}
          type="button"
          aria-disabled={inactive}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Regenerate the ${name} section`}
          title={hint}
          onClick={() => {
            if (busy) return;
            if (locked) onExplain("Wait for the other section to finish regenerating first.");
            else setOpen((v) => !v);
          }}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground shadow-sm transition-colors",
            "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            inactive && !busy && "opacity-60",
            busy && "cursor-wait",
          )}
        >
          {busy ? <PrismOrb /> : <RefreshCw size={13} aria-hidden="true" />}
          {busy ? "Regenerating…" : "Regenerate"}
        </button>
        {busy ? (
          <div className="absolute right-0 top-9 w-60 rounded-xl border border-border bg-background p-3 text-xs shadow-lg" role="status" aria-live="polite">
            <ol className="space-y-1.5">
              {(steps.length ? steps : ["Starting…"]).map((s, i, all) => {
                const current = i === all.length - 1;
                return (
                  <li key={s} className={cn("pf-step flex items-center gap-2", current ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <span className="flex size-4 shrink-0 items-center justify-center">{current ? <PrismOrb /> : <Check size={13} aria-hidden="true" />}</span>
                    {s}
                  </li>
                );
              })}
            </ol>
            <Button size="sm" variant="outline" className="mt-2.5 w-full" onClick={onCancel}>Cancel</Button>
          </div>
        ) : null}

        {open ? (
          <div
            role="dialog"
            aria-label={`Regenerate ${name}`}
            className="absolute right-0 top-9 z-30 w-[22rem] max-w-[calc(100vw-3rem)] rounded-xl border border-border bg-background p-3 text-left text-xs leading-normal text-foreground shadow-lg"
          >
            <p className="text-sm font-semibold">Regenerate {name}</p>
            <p className="mt-0.5 text-muted-foreground">{cap.purpose}</p>

            <fieldset className="mt-3">
              <legend className="font-medium">What to change</legend>
              <label className={cn("mt-1 flex items-start gap-2", !cap.usable && "opacity-60")}>
                <input type="checkbox" className="mt-0.5" checked={cap.usable && doText} disabled={!cap.usable} onChange={(e) => setDoText(e.target.checked)} />
                <span>Text{!cap.usable && cap.reason ? <span className="block text-[11px] text-muted-foreground">{cap.reason}</span> : null}</span>
              </label>
              <label className="mt-1 flex items-start gap-2">
                <input type="checkbox" className="mt-0.5" checked={designOn} disabled={!cap.usable} onChange={(e) => setDoDesign(e.target.checked)} />
                <span>Design <span className="text-muted-foreground">(background, button, spacing, alignment)</span>
                  {hasDesign ? <span className="block text-[11px] text-muted-foreground">This section already has a design. Ticking this replaces it. Undo brings it back.</span> : null}
                </span>
              </label>
            </fieldset>

            {designOn ? (
              <div className="mt-3">
                <label htmlFor={`${id}-wishes`} className="font-medium">Design wishes <span className="font-normal text-muted-foreground">(optional)</span></label>
                <textarea
                  id={`${id}-wishes`}
                  value={wishes}
                  rows={2}
                  maxLength={400}
                  placeholder="For example: calm and minimal, or make this stand out with a button to my email"
                  onChange={(e) => setWishes(e.target.value)}
                  className="mt-1 w-full resize-y rounded-md border border-border bg-background p-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">Prism AI picks from set looks that stay readable. It never adds a link you do not already have.</p>
              </div>
            ) : null}

            {cap.usable && doText && cap.create !== "none" ? (
              <div className="mt-3">
                <label htmlFor={`${id}-details`} className="font-medium">
                  Your details <span className="font-normal text-muted-foreground">{cap.needsDetails ? "(needed here)" : "(optional)"}</span>
                </label>
                <textarea
                  id={`${id}-details`}
                  ref={field}
                  value={details}
                  rows={5}
                  maxLength={DETAILS_MAX}
                  placeholder={cap.detailsHint}
                  onChange={(e) => setDetails(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(); } }}
                  className="mt-1 w-full resize-y rounded-md border border-border bg-background p-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="mt-1 flex justify-between gap-2 text-[11px] text-muted-foreground">
                  <span aria-live="polite">{whatItDoes}</span>
                  <span className="shrink-0 tabular-nums">{details.length}/{DETAILS_MAX}</span>
                </p>
              </div>
            ) : cap.usable && doText ? (
              <p className="mt-3 text-muted-foreground">Details cannot be used here, because this content is imported. Prism AI rewords what is there.</p>
            ) : null}

            {showStyle ? (
              <div className="mt-3 space-y-2">
                <Segment label="Tone" value={tone} options={TONES} labels={TONE_LABEL} onChange={setTone} firstRef={cap.create === "none" ? first : undefined} />
                <Segment label="Length" value={length} options={LENGTHS} labels={LENGTH_LABEL} onChange={setLength} />
              </div>
            ) : null}

            <div className="mt-3 flex items-center justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setOpen(false); trigger.current?.focus(); }}>Cancel</Button>
              <Button size="sm" variant="accent" disabled={!canSubmit} onClick={() => void submit()}>
                <RefreshCw /> Regenerate
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** A row of exclusive choices, such as the tone. */
function Segment<T extends string>({ label, value, options, labels, onChange, firstRef }: {
  label: string;
  value: T;
  options: readonly T[];
  labels: Record<T, string>;
  onChange: (v: T) => void;
  firstRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <span className="w-12 shrink-0 font-medium">{label}</span>
      {options.map((o, i) => (
        <button
          key={o}
          ref={i === 0 ? firstRef : undefined}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "rounded-full border px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === o ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground hover:bg-muted",
          )}
        >
          {labels[o]}
        </button>
      ))}
    </div>
  );
}
