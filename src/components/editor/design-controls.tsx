"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ALIGN_LABEL, BACKGROUND_HELP, BACKGROUND_LABEL, BUTTON_SHAPE_LABEL, BUTTON_STYLE_LABEL, CARD_SIZE_LABEL, SPACING_LABEL,
  ctaTargets, designOf, sameDesign, DEFAULT_DESIGN,
} from "@/lib/design";
import { designBackgrounds, type Block, type BlockDesign, type Profile } from "@/lib/schema";
import { currentLayoutId, isLayoutOf, isPinned, layoutChoices } from "@/lib/skills/design-apply";
import { cn } from "@/lib/utils";

function Segmented<K extends string>({ label, value, labels, onPick }: { label: string; value: K; labels: Record<K, string>; onPick: (k: K) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex gap-1">
        {(Object.keys(labels) as K[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onPick(k)}
            className={cn("h-8 flex-1 rounded-md border px-1.5 text-xs", value === k ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-muted")}>
            {labels[k]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Hand-edit a section's design. Every option is one the renderer guarantees is readable. */
/**
 * The layouts of a section, with what each one is for. Choosing one applies it at once in the preview and changes only
 * `design.variant`. It makes no request to any AI service.
 */
function LayoutPicker({ block, onLayout }: { block: Block; onLayout: (id: string | null) => void }) {
  const choices = layoutChoices(block.type);
  if (!choices.length) return null;
  const current = currentLayoutId(block);
  return (
    <div data-testid="layout-picker">
      <p className="mb-1 text-xs font-medium">Layout</p>
      <div role="radiogroup" aria-label="Layout" className="space-y-1.5">
        {choices.map((c) => {
          const selected = current === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={selected} data-layout={c.id} onClick={() => onLayout(c.id)}
              className={cn("w-full rounded-md border px-2.5 py-2 text-left", selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-input bg-background hover:bg-muted")}>
              <span className="flex items-center gap-1.5 text-xs font-medium">
                {c.name}
                {c.isDefault ? <span className="rounded bg-muted px-1 text-[10px] font-normal text-muted-foreground">Default</span> : null}
                {selected ? <Check className="ml-auto size-3.5 text-primary" aria-hidden="true" /> : null}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">{c.summary}</span>
            </button>
          );
        })}
      </div>
      {isLayoutOf(block.type, block.design?.variant) ? (
        <p data-testid="layout-origin" className="mt-1.5 text-[11px] text-muted-foreground">
          {isPinned(block) ? "Chosen by you. Design plans keep it." : "Chosen automatically. Pick a layout to keep it."}
        </p>
      ) : null}
      {isLayoutOf(block.type, block.design?.variant) ? <button type="button" className="mt-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => onLayout(null)}>Use the default layout</button> : null}
    </div>
  );
}
export function DesignControls({ block, profile, hero, onChange, onLayout }: { block: Block; profile: Pick<Profile, "email" | "links">; hero: boolean; onChange: (design: BlockDesign | undefined) => void; onLayout: (id: string | null) => void }) {
  const d = designOf(block);
  const set = (patch: Partial<BlockDesign>) => {
    const next = { ...d, ...patch };
    onChange(sameDesign({ design: next }, { design: undefined }) ? undefined : next);
  };
  const targets = ctaTargets(profile);
  const ctaTarget = d.cta && targets.some((t) => t.value === d.cta!.target) ? d.cta.target : "";
  return (
    <details className="rounded-md border border-border p-2" data-testid="design-controls">
      <summary className="cursor-pointer text-xs font-medium">Design</summary>
      <div className="mt-2 space-y-3">
        <LayoutPicker block={block} onLayout={onLayout} />
        <div>
          <label htmlFor="design-bg" className="mb-1 block text-xs font-medium">Background</label>
          <select id="design-bg" value={d.background} onChange={(e) => set({ background: e.target.value as BlockDesign["background"] })}
            className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm">
            {designBackgrounds.map((b) => <option key={b} value={b}>{BACKGROUND_LABEL[b]}</option>)}
          </select>
          <p className="mt-1 text-[11px] text-muted-foreground">{BACKGROUND_LABEL[d.background]}: {BACKGROUND_HELP[d.background]}.</p>
        </div>
        {hero ? null : <Segmented label="Text alignment" value={d.align} labels={ALIGN_LABEL} onPick={(align) => set({ align })} />}
        <Segmented label="Spacing" value={d.spacing} labels={SPACING_LABEL} onPick={(spacing) => set({ spacing })} />
        <Segmented label="Button style" value={d.buttonStyle} labels={BUTTON_STYLE_LABEL} onPick={(buttonStyle) => set({ buttonStyle })} />
        <Segmented label="Button shape" value={d.buttonShape} labels={BUTTON_SHAPE_LABEL} onPick={(buttonShape) => set({ buttonShape })} />
        <Segmented label="Card size" value={d.cardSize} labels={CARD_SIZE_LABEL} onPick={(cardSize) => set({ cardSize })} />
        <div>
          <p className="mb-1 text-xs font-medium">Section button</p>
          {targets.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">Add an email or a link in the Profile tab to give this section a button.</p>
          ) : (
            <div className="space-y-1.5">
              <select aria-label="Button opens" value={ctaTarget} onChange={(e) => set({ cta: e.target.value ? { label: d.cta?.label || "Get in touch", target: e.target.value } : null })}
                className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm">
                <option value="">No button</option>
                {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              {ctaTarget ? (
                <input aria-label="Button label" maxLength={40} key={d.cta?.label} defaultValue={d.cta?.label ?? ""}
                  onBlur={(e) => set({ cta: { label: e.target.value.trim() || "Get in touch", target: ctaTarget } })}
                  className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm" placeholder="Button label" />
              ) : null}
            </div>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(undefined)} disabled={sameDesign(block, { design: DEFAULT_DESIGN })}>Reset design</Button>
      </div>
    </details>
  );
}
