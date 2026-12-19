"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import type { Field } from "@/blocks/definitions";
import { AssetField } from "@/components/editor/asset-field";
import type { AssetRef } from "@/lib/schema";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Data = Record<string, any>;

function emptyItem(fields: Field[]): Data {
  const o: Data = {};
  for (const f of fields) {
    o[f.name] = f.kind === "tags" || f.kind === "list" ? [] : f.kind === "asset" ? null : f.kind === "boolean" ? false : f.kind === "number" ? 0 : f.kind === "select" ? f.options[0]?.value ?? "" : "";
  }
  return o;
}

const fieldId = (path: string) => `f-${path.replace(/[^a-zA-Z0-9]/g, "-")}`;

/** Renders an editable form from a block's declarative field list. */
export function FieldForm({ fields, data, onChange, path = "" }: { fields: Field[]; data: Data; onChange: (d: Data) => void; path?: string }) {
  const set = (name: string, v: unknown) => onChange({ ...data, [name]: v });
  return (
    <div className="space-y-3.5">
      {fields.map((f) => {
        const id = fieldId(`${path}.${f.name}`);
        const v = data?.[f.name];
        switch (f.kind) {
          case "text":
          case "url":
          case "number":
            return (
              <div key={f.name} className="space-y-1">
                <label htmlFor={id} className="text-xs font-medium">{f.label}</label>
                <Input id={id} type={f.kind === "number" ? "number" : f.kind === "url" ? "url" : "text"} value={v ?? ""} placeholder={f.placeholder}
                  onChange={(e) => set(f.name, f.kind === "number" ? (e.target.value === "" ? 0 : Number(e.target.value)) : e.target.value)} />
                {f.help ? <p className="text-[11px] text-muted-foreground">{f.help}</p> : null}
              </div>
            );
          case "textarea":
            return (
              <div key={f.name} className="space-y-1">
                <label htmlFor={id} className="text-xs font-medium">{f.label}</label>
                <Textarea id={id} rows={4} value={v ?? ""} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
              </div>
            );
          case "tags":
            return (
              <div key={f.name} className="space-y-1">
                <label htmlFor={id} className="text-xs font-medium">{f.label}</label>
                <TagsInput id={id} value={v ?? []} placeholder={f.placeholder} onChange={(t) => set(f.name, t)} />
              </div>
            );
          case "select":
            return (
              <div key={f.name} className="space-y-1">
                <label htmlFor={id} className="text-xs font-medium">{f.label}</label>
                <select id={id} value={v ?? ""} onChange={(e) => set(f.name, e.target.value)} className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm">
                  {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            );
          case "boolean":
            return (
              <label key={f.name} className="flex items-center justify-between gap-3 text-xs font-medium">
                {f.label}
                <Switch checked={!!v} onCheckedChange={(c: boolean) => set(f.name, c)} aria-label={f.label} />
              </label>
            );
          case "asset":
            return <AssetField key={f.name} label={f.label} accept={f.accept} value={(v as AssetRef) ?? null} onChange={(a) => set(f.name, a)} />;
          case "list": {
            const items: Data[] = Array.isArray(v) ? v : [];
            const update = (i: number, d: Data) => set(f.name, items.map((x, j) => (j === i ? d : x)));
            const move = (i: number, dir: -1 | 1) => {
              const next = [...items];
              const [x] = next.splice(i, 1);
              next.splice(i + dir, 0, x);
              set(f.name, next);
            };
            return (
              <fieldset key={f.name} className="space-y-2">
                <legend className="mb-1 text-xs font-semibold">{f.label}</legend>
                {items.map((item, i) => (
                  <details key={i} className="rounded-lg border bg-card" open={items.length <= 1}>
                    <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="truncate">{String(item.title || item.name || item.label || item.role || item.degree || item.caption || item.quote || `${f.itemLabel} ${i + 1}`)}</span>
                      <span className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.preventDefault()}>
                        <Button type="button" size="icon-xs" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${f.itemLabel} up`}><ChevronUp /></Button>
                        <Button type="button" size="icon-xs" variant="ghost" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${f.itemLabel} down`}><ChevronDown /></Button>
                        <Button type="button" size="icon-xs" variant="ghost" onClick={() => set(f.name, items.filter((_, j) => j !== i))} aria-label={`Delete ${f.itemLabel}`}><Trash2 /></Button>
                      </span>
                    </summary>
                    <div className="border-t px-3 py-3">
                      <FieldForm fields={f.fields} data={item} onChange={(d) => update(i, d)} path={`${path}.${f.name}.${i}`} />
                    </div>
                  </details>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={items.length >= f.max} onClick={() => set(f.name, [...items, emptyItem(f.fields)])}>
                  <Plus /> Add {f.itemLabel.toLowerCase()}
                </Button>
              </fieldset>
            );
          }
        }
      })}
    </div>
  );
}

function TagsInput({ id, value, onChange, placeholder }: { id: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <Input
      id={id}
      defaultValue={value.join(", ")}
      placeholder={placeholder}
      onBlur={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 40))}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
    />
  );
}
