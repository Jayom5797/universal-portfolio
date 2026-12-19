"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { presets } from "@/lib/presets";
import { themeIds, type ThemeId } from "@/lib/schema";
import { themeMap } from "@/lib/themes";
import { cn } from "@/lib/utils";

export interface OnboardingChoice { presetId: string; themeId: ThemeId; withDemo: boolean }

/** Step 1 of a new portfolio: profession preset, theme and whether to start from sample content. */
export function Onboarding({ initialPreset, onDone, extra, submitLabel, busy }: {
  initialPreset?: string; onDone: (c: OnboardingChoice) => void; extra?: React.ReactNode; submitLabel: string; busy?: boolean;
}) {
  const start = presets.find((p) => p.id === initialPreset) ?? presets[0];
  const [presetId, setPresetId] = useState(start.id);
  const [themeId, setThemeId] = useState<ThemeId>(start.theme.id);
  const [withDemo, setWithDemo] = useState(true);
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); onDone({ presetId, themeId, withDemo }); }}>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">1 · What do you want to show?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {presets.map((p) => (
            <button type="button" key={p.id} onClick={() => { setPresetId(p.id); setThemeId(p.theme.id); }} aria-pressed={presetId === p.id}
              className={cn("rounded-lg border bg-card p-3 text-left", presetId === p.id && "border-primary ring-1 ring-primary")}>
              <span className="block text-sm font-semibold">{p.name}</span>
              <span className="block text-xs text-muted-foreground">{p.signature}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">2 · Pick a look (change it anytime)</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {themeIds.map((t) => (
            <button type="button" key={t} onClick={() => setThemeId(t)} aria-pressed={themeId === t}
              className={cn("rounded-lg border bg-card p-3 text-left", themeId === t && "border-primary ring-1 ring-primary")}>
              <span className="block text-sm font-semibold" style={{ fontFamily: themeMap[t].fonts.heading }}>{themeMap[t].name}</span>
              <span className="block text-[11px] text-muted-foreground">{themeMap[t].description}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center justify-between gap-4 rounded-lg border bg-card p-3 text-sm">
        <span><span className="font-medium">Start from sample content</span><span className="block text-xs text-muted-foreground">Fictional example text and files you replace. The page shows a demo banner until you confirm you replaced it.</span></span>
        <Switch checked={withDemo} onCheckedChange={(c: boolean) => setWithDemo(c)} aria-label="Start from sample content" />
      </label>
      {extra}
      <Button type="submit" size="lg" disabled={busy}>{submitLabel}</Button>
    </form>
  );
}
