"use client";

import { useRef, useState } from "react";
import { PrismOrb } from "@/components/ui/prism-orb";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AssetKind } from "@/blocks/definitions";
import type { AssetRef } from "@/lib/schema";
import { checkFile, uploadRules } from "@/lib/uploads";
import { useEditorEnv } from "@/components/editor/editor-env";
import { uploadFile } from "@/lib/upload-client";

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
    if (!env.canUpload) return setError("Sign in to upload your own files. Guest Prisms can use the sample files.");
    setBusy(true);
    try {
      const ref = await uploadFile(accept, file);
      await env.onUploaded?.(ref, accept);
      onChange(ref);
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
        {busy ? <PrismOrb /> : <Upload />}{busy ? "Uploading…" : value?.key ? "Replace file" : "Upload file"}
      </Button>
      <p className="text-[11px] text-muted-foreground">{rule.label}</p>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

