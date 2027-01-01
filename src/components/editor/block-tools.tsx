"use client";

import { useState } from "react";
import { PrismOrb } from "@/components/ui/prism-orb";
import { GitBranch, Table } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Block } from "@/lib/schema";
import { fetchGithubRepos } from "@/lib/github";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Imports public repositories from the GitHub REST API (unauthenticated, 60 requests per hour per IP). */
export function GithubImport({ block, onChange, onImported }: { block: Block; onChange: (data: Record<string, unknown>) => void; onImported?: (username: string) => boolean }) {
  const data = block.data as any;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run() {
    setMsg(null);
    setBusy(true);
    try {
      const items = await fetchGithubRepos(String(data.username ?? ""));
      onChange({ ...data, items, importedAt: new Date().toISOString() });
      const linked = onImported?.(String(data.username ?? "")) ?? false;
      setMsg(`Imported ${items.length} repositories${linked ? " and added your GitHub link to your profile" : ""}. Review and edit them below.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-1.5 rounded-lg border border-dashed p-3">
      <Button type="button" size="sm" variant="secondary" onClick={run} disabled={busy}>{busy ? <PrismOrb /> : <GitBranch />} Import from GitHub</Button>
      <p className="text-[11px] text-muted-foreground">Replaces the list with up to 6 of the user&apos;s public repositories, most-starred first.</p>
      {msg ? <p role="status" className="text-xs">{msg}</p> : null}
    </div>
  );
}

/** Parses "label,value" lines into chart points, rejecting non-numeric values with the line number. */
export function CsvImport({ block, onChange }: { block: Block; onChange: (data: Record<string, unknown>) => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  function apply() {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const points: { label: string; value: number }[] = [];
    for (const [i, line] of lines.entries()) {
      const [label, raw] = line.split(/[,;\t]/).map((s) => s?.trim());
      if (i === 0 && raw !== undefined && Number.isNaN(Number(raw))) continue; // header row
      const value = Number(raw);
      if (!label || raw === undefined || !Number.isFinite(value)) return setMsg(`Line ${i + 1} is not "label,number": ${line.slice(0, 40)}`);
      points.push({ label: label.slice(0, 40), value });
    }
    if (!points.length) return setMsg("Paste at least one line like: Jan,42");
    if (points.length > 40) return setMsg("At most 40 data points.");
    onChange({ ...(block.data as any), points });
    setMsg(`Loaded ${points.length} points.`);
  }
  return (
    <div className="space-y-1.5 rounded-lg border border-dashed p-3">
      <label className="text-xs font-medium" htmlFor={`csv-${block.id}`}>Paste CSV (label,value per line)</label>
      <Textarea id={`csv-${block.id}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={"month,value\nJan,42\nFeb,48"} />
      <Button type="button" size="sm" variant="secondary" onClick={apply}><Table /> Use this data</Button>
      {msg ? <p role="status" className="text-xs">{msg}</p> : null}
    </div>
  );
}

