"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PrismOrb } from "@/components/ui/prism-orb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset, resetPassword } from "@/lib/auth-client";

/** Step 1: the person enters their email and is told, in the same words for everyone, that a link is on its way. */
export function ForgotForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    const email = String(form.get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    setBusy(true);
    try { setSent(await requestPasswordReset(email)); }
    catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-md bg-accent p-3 text-sm text-accent-foreground">{sent}</p>
        <p className="text-sm text-muted-foreground">Nothing arrived? Check your spam folder, or wait a minute and ask again.</p>
        <Link className="text-sm underline" href="/signin">Back to sign in</Link>
      </div>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }} className="space-y-4" noValidate>
      <div className="space-y-1"><label htmlFor="email" className="text-sm font-medium">Email</label><Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required autoFocus /></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}Send the link</Button>
      <p className="text-center text-sm text-muted-foreground"><Link className="underline" href="/signin">Back to sign in</Link></p>
    </form>
  );
}

/** Step 2: the page opened from the email. The token is in the part of the address after #, which is never sent to a server. */
export function ResetForm() {
  const router = useRouter();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The token is read once and kept. React runs effects twice in development, and by the second run the address
  // fragment has already been removed from the address bar.
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (seen.current === undefined) {
      const t = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token");
      seen.current = t && t.length >= 20 ? t : null;
      // Take the token out of the address bar and history, so it is not left lying around.
      if (t) window.history.replaceState(null, "", window.location.pathname);
    }
    // Read after mount: the address fragment exists only in the browser.
    setToken(seen.current);
  }, []);

  async function submit(form: FormData) {
    setError(null);
    const password = String(form.get("password") ?? "");
    const again = String(form.get("again") ?? "");
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    if (password !== again) return setError("The two passwords are not the same.");
    if (!token) return;
    setBusy(true);
    try {
      await resetPassword(token, password);
      router.replace("/signin?reset=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  if (token === undefined) return <p className="text-center text-sm text-muted-foreground">One moment…</p>;
  if (token === null) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">This link is incomplete or has already been used.</p>
        <Link className="text-sm underline" href="/forgot-password">Ask for a new link</Link>
      </div>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }} className="space-y-4" noValidate>
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">New password</label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required autoFocus />
        <p className="text-xs text-muted-foreground">At least 8 characters. You will be signed out on every device.</p>
      </div>
      <div className="space-y-1"><label htmlFor="again" className="text-sm font-medium">New password again</label><Input id="again" name="again" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error} {/expired|already used/.test(error) ? <Link className="underline" href="/forgot-password">Ask for a new link</Link> : null}</p> : null}
      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}Save new password</Button>
    </form>
  );
}
