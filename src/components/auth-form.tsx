"use client";

import Link from "next/link";
import { PrismOrb } from "@/components/ui/prism-orb";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get("from");
  const fromGuest = from === "guest";
  const fromAi = from === "ai";
  const justReset = params.get("reset") === "1";
  const carry = from === "guest" || from === "ai" ? `?from=${from}` : "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "signup") await signUp({ email, password, name });
      else await signIn({ email, password });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
      return;
    }
    // Accounts work straight away: there is no email to confirm.
    router.replace(fromAi ? "/dashboard?start=ai" : fromGuest ? "/dashboard?import=guest" : "/dashboard");
  }

  return (
    <form action={submit} className="space-y-4" noValidate>
      {justReset && mode === "signin" ? <p role="status" className="rounded-md bg-accent p-3 text-sm text-accent-foreground">Your password was changed. Sign in with the new one.</p> : null}
      {fromAi ? <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">Prism AI opens right after you {mode === "signup" ? "create your account" : "sign in"}.</p> : null}
      {fromGuest ? <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">Your guest Prism will be offered for import after you {mode === "signup" ? "create your account" : "sign in"}.</p> : null}
      {mode === "signup" ? (
        <div className="space-y-1"><label htmlFor="name" className="text-sm font-medium">Name</label><Input id="name" name="name" autoComplete="name" maxLength={80} /></div>
      ) : null}
      <div className="space-y-1"><label htmlFor="email" className="text-sm font-medium">Email</label><Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="password" className="text-sm font-medium">Password</label>
          {mode === "signin" ? <Link className="text-xs text-muted-foreground underline" href="/forgot-password">Forgot password?</Link> : null}
        </div>
        <Input id="password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} maxLength={128} required />
        {mode === "signup" ? <p className="text-xs text-muted-foreground">At least 8 characters.</p> : null}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}{mode === "signup" ? "Create account" : "Sign in"}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "signup" ? <>Have an account? <Link className="underline" href={`/signin${carry}`}>Sign in</Link></> : <>New here? <Link className="underline" href={`/signup${carry}`}>Create an account</Link></>}
      </p>
    </form>
  );
}
