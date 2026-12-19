"use client";

import { useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AssetKind } from "@/blocks/definitions";
import type { AssetRef } from "@/lib/schema";
import { checkFile, uploadRules } from "@/lib/uploads";
import { useEditorEnv } from "@/components/editor/editor-env";
import { backend } from "@/lib/backend";

/**
 * POSTs JSON to one of our API routes. If the server could not read the session cookie (401), refresh the
 * session (which rewrites the cookie) and retry once. Observed in testing: an occasional 401 while signed in.
 */
async function postJson(url: string, body: unknown): Promise<Response> {
  const send = () => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const first = await send();
  if (first.status !== 401) return first;
  const { data } = await backend().auth.getSession();
  return data?.session ? send() : first;
}

/** Uploads straight from the browser to S3 with a presigned POST, then asks the server to validate the file. */
export function AssetField({ label, accept, value, onChange }: { label: string; accept: AssetKind; value: AssetRef | null; onChange: (v: AssetRef | null) => void }) {
  const env = useEditorEnv();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rule = uploadRules[accept];

  async function upload(file: File) {
    setError(null);
    const pre = checkFile(accept, file.name, file.size);
    if (!pre.ok) return setError(pre.error);
    if (!env.canUpload) return setError("Sign in to upload your own files. Guest drafts can use the sample files.");
    setBusy(true);
    try {
      const sign = await postJson("/api/assets/presign", { kind: accept, name: file.name, size: file.size });
      const s = await sign.json();
      if (!sign.ok) throw new Error(s.error ?? "Could not start the upload.");
      const form = new FormData();
      Object.entries(s.fields as Record<string, string>).forEach(([k, v]) => form.append(k, v));
      form.append("file", file);
      const put = await fetch(s.url, { method: "POST", body: form });
      if (!put.ok) throw new Error(put.status === 400 || put.status === 403 ? "The storage service rejected this file (type or size)." : "Upload failed. Check your connection and retry.");
      const conf = await postJson("/api/assets/confirm", { key: s.key, kind: accept, name: file.name });
      const c = await conf.json();
      if (!conf.ok) throw new Error(c.error ?? "The file could not be validated.");
      await env.onUploaded?.(c.ref as AssetRef, accept);
      onChange(c.ref as AssetRef);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium">{label}</p>
      {value?.key ? (
        <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-2.5 py-1.5 text-xs">
          <span className="truncate" title={value.name}>{value.name || value.key}{value.key.startsWith("samples/") ? " (sample)" : ""}</span>
          <button type="button" onClick={() => onChange(null)} className="text-muted-foreground hover:text-foreground" aria-label={`Remove ${label}`}><X size={14} /></button>
        </div>
      ) : null}
      <input ref={input} type="file" className="sr-only" accept={Object.keys(rule.types).map((e) => `.${e}`).join(",")} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} aria-label={label} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}{busy ? "Uploading…" : value?.key ? "Replace file" : "Upload file"}
      </Button>
      <p className="text-[11px] text-muted-foreground">{rule.label}</p>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
