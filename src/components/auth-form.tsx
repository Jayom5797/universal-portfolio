"use client";

import Link from "next/link";
import { PrismOrb } from "@/components/ui/prism-orb";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { backend, friendlyError } from "@/lib/backend";

/** Sends a fresh verification link that opens /verified on this site. */
export async function resendVerification(email: string): Promise<string> {
  const { error } = await backend().auth.resendVerificationEmail({ email, callbackURL: `${window.location.origin}/verified` });
  if (error) return friendlyError(error as { code?: string });
  return `We sent a new verification link to ${email}. It can take a minute to arrive; check spam too.`;
}

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get("from");
  const fromGuest = from === "guest";
  const fromAi = from === "ai";
  const carry = from === "guest" || from === "ai" ? `?from=${from}` : "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Set when the account exists but its email is not verified yet (new sign-up, or an older account signing in). */
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    setNotice(null);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    setBusy(true);
    const callbackURL = `${window.location.origin}/verified${carry}`;
    const res = mode === "signup"
      ? await backend().auth.signUp.email({ email, password, name: name || email.split("@")[0], callbackURL })
      : await backend().auth.signIn.email({ email, password });
    setBusy(false);
    const code = (res.error as { code?: string } | null)?.code;
    if (code === "EMAIL_NOT_VERIFIED") { setPending(email); return; }
    if (res.error) return setError(friendlyError(res.error as { code?: string }));
    // With verification required, sign-up returns no session: the user must click the link first.
    const session = (res.data as { session?: unknown } | null)?.session ?? (res.data as { token?: unknown } | null)?.token;
    if (mode === "signup" && !session) { setPending(email); return; }
    router.replace(fromAi ? "/dashboard?start=ai" : fromGuest ? "/dashboard?import=guest" : "/dashboard");
  }

  if (pending) {
    return (
      <div className="space-y-4">
        <div className="spectrum-border rounded-xl p-5">
          <MailCheck size={22} style={{ color: "var(--spectrum-2)" }} />
          <h2 className="mt-3 text-lg font-semibold">Check your inbox</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signup" ? "We sent a verification link to " : "Your email isn't verified yet. We sent a verification link to "}
            <strong className="text-foreground">{pending}</strong>. Click it to finish setting up your Prism, then sign in.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">It can take a minute. Check spam or promotions if you don&apos;t see it.</p>
        </div>
        {notice ? <p role="status" className="text-sm">{notice}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={async () => { setBusy(true); setNotice(await resendVerification(pending)); setBusy(false); }}>
            {busy ? <PrismOrb /> : null} Send the link again
          </Button>
          <Button variant="ghost" onClick={() => { setPending(null); setNotice(null); }}>Use another email</Button>
        </div>
        {mode === "signup" ? <p className="text-sm text-muted-foreground">Already verified? <Link className="underline" href={`/signin${carry}`}>Sign in</Link></p> : null}
      </div>
    );
  }

  return (
    <form action={submit} className="space-y-4" noValidate>
      {fromAi ? <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">Prism AI opens right after you {mode === "signup" ? "create your account" : "sign in"}.</p> : null}
      {fromGuest ? <p className="rounded-md bg-accent p-3 text-sm text-accent-foreground">Your guest Prism will be offered for import after you {mode === "signup" ? "create your account" : "sign in"}.</p> : null}
      {mode === "signup" ? (
        <div className="space-y-1"><label htmlFor="name" className="text-sm font-medium">Name</label><Input id="name" name="name" autoComplete="name" /></div>
      ) : null}
      <div className="space-y-1"><label htmlFor="email" className="text-sm font-medium">Email</label><Input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div className="space-y-1">
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="text-sm font-medium">Password</label>
          {mode === "signin" ? <Link href="/forgot" className="text-xs text-muted-foreground underline-offset-2 hover:underline">Forgot password?</Link> : null}
        </div>
        <Input id="password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required />
        {mode === "signup" ? <p className="text-xs text-muted-foreground">At least 8 characters. We&apos;ll email you a link to verify your address.</p> : null}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" variant="accent" className="w-full" size="lg" disabled={busy}>{busy ? <PrismOrb /> : null}{mode === "signup" ? "Create account" : "Sign in"}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "signup" ? <>Have an account? <Link className="underline" href={`/signin${carry}`}>Sign in</Link></> : <>New here? <Link className="underline" href={`/signup${carry}`}>Create an account</Link></>}
      </p>
    </form>
  );
}

