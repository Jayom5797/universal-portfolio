"use client";

import { useId, useState } from "react";
import { PrismOrb } from "@/components/ui/prism-orb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { validateSlug } from "@/lib/slug";

interface Props {
  /** "publish" is shown on the first publish; "edit" when the person chose to change the address. */
  mode: "edit" | "publish";
  current: string;
  /** A published page moves with its address, and the old address stops working. */
  published: boolean;
  onClose: () => void;
  /** Saves the address (when it changed) and, for "publish", publishes. Throws an Error whose message is shown. */
  onSubmit: (slug: string) => Promise<void>;
}

/**
 * Where a Prism Profile lives (/p/<address>). A new portfolio gets an address made from the person's name; this
 * dialog is where they change it, and where they confirm it just before the first publish.
 */
export function AddressDialog({ open, ...rest }: Props & { open: boolean }) {
  const { onClose } = rest;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        {/* The form is mounted only while the dialog is open, so it starts from the current address every time. */}
        <AddressForm {...rest} />
      </DialogContent>
    </Dialog>
  );
}

function AddressForm({ mode, current, published, onClose, onSubmit }: Props) {
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const check = validateSlug(value);
  const changed = check.ok && check.slug !== current;
  const publish = mode === "publish";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!check.ok) { setError(check.error); return; }
    setBusy(true);
    setError(null);
    try { await onSubmit(check.slug); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save the address."); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{publish ? "Publish your Prism" : "Change your address"}</DialogTitle>
        <DialogDescription>
          {publish
            ? "This is where your Prism Profile will live. You can change it later."
            : published ? "Your published page moves to the new address. The old address stops working." : "Nothing is public until you publish."}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-1">
        <label htmlFor={`${id}-slug`} className="text-sm font-medium">Prism Profile address</label>
        <div className="flex items-center gap-1 text-sm">
          <span className="text-muted-foreground">/p/</span>
          <input id={`${id}-slug`} value={value} autoFocus autoComplete="off" spellCheck={false} maxLength={40} aria-invalid={!!error || !check.ok}
            onChange={(e) => { setValue(e.target.value.toLowerCase()); setError(null); }}
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-sm" />
        </div>
        <p className="text-xs text-muted-foreground">3 to 40 lowercase letters, numbers or hyphens.</p>
        {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : !check.ok && value.trim() ? <p className="text-xs text-destructive">{check.error}</p> : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="accent" disabled={busy || !check.ok || (!publish && !changed)}>
          {busy ? <PrismOrb /> : null}{publish ? (changed ? "Save address and publish" : "Publish") : "Save address"}
        </Button>
      </DialogFooter>
    </form>
  );
}
