"use client";

import Link from "next/link";
import { PrismOrb } from "@/components/ui/prism-orb";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { backend, friendlyError } from "@/lib/backend";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    const a = String(form.get("password") ?? ""), b = String(form.get("confirm") ?? "");
    if (a.length < 8) return setError("Use a password of at least 8 characters.");
    if (a !== b) return setError("The two passwords don't match.");
    setBusy(true);
    const { error } = await backend().auth.resetPassword({ token, newPassword: a });
    setBusy(false);
    if (error) return setError(friendlyError(error as { code?: string }));
    setDone(true);
  }

  if (!token) return <p className="text-sm">This reset link is incomplete. <Link className="underline" href="/forgot">Ask for a new one</Link>.</p>;
  if (done) return (
    <div className="spectrum-border rounded-xl p-5">
      <Check size={22} className="text-emerald-600" />
      <p className="mt-3 text-sm">Your password is changed. Sign in with the new one.</p>
      <Button className="mt-4" render={<Link href="/signin" />} nativeButton={false}>Sign in</Button>
    </div>
  );
  return (
    <form action={submit} className="space-y-4" noValidate>
      <div className="space-y-1"><label htmlFor="password" className="text-sm font-medium">New password</label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
      <div className="space-y-1"><label htmlFor="confirm" className="text-sm font-medium">Repeat new password</label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}Set new password</Button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <Suspense><ResetForm /></Suspense>
      </main>
    </div>
  );
}

