"use client";

import Link from "next/link";
import { PrismOrb } from "@/components/ui/prism-orb";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { backend, friendlyError } from "@/lib/backend";

export default function ForgotPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    const email = String(form.get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    setBusy(true);
    const { error } = await backend().auth.requestPasswordReset({ email, redirectTo: `${window.location.origin}/reset` });
    setBusy(false);
    // The backend answers the same for known and unknown addresses, so we do too.
    if (error && (error as { code?: string }).code === "over_request_rate_limit") return setError(friendlyError(error as { code?: string }));
    setSent(email);
  }

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">Reset your password</h1>
        {sent ? (
          <div className="spectrum-border mt-4 rounded-xl p-5">
            <MailCheck size={22} style={{ color: "var(--spectrum-2)" }} />
            <p className="mt-3 text-sm">If <strong>{sent}</strong> has a Prism account, a reset link is on its way. It can take a minute; check spam too.</p>
            <p className="mt-3 text-sm text-muted-foreground"><Link className="underline" href="/signin">Back to sign in</Link></p>
          </div>
        ) : (
          <form action={submit} className="mt-4 space-y-4" noValidate>
            <p className="text-sm text-muted-foreground">Enter the email you signed up with. We&apos;ll send a link to choose a new password.</p>
            <div className="space-y-1"><label htmlFor="email" className="text-sm font-medium">Email</label><Input id="email" name="email" type="email" autoComplete="email" required /></div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}Send reset link</Button>
            <p className="text-center text-sm text-muted-foreground"><Link className="underline" href="/signin">Back to sign in</Link></p>
          </form>
        )}
      </main>
    </div>
  );
}

