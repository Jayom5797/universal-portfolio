"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";

/** Where the verification email's link lands. The backend adds ?error=... when the link is invalid or expired. */
function Verified() {
  const params = useSearchParams();
  const error = params.get("error");
  const from = params.get("from");
  const carry = from === "ai" || from === "guest" ? `?from=${from}` : "";
  if (error) return (
    <div className="rounded-xl border p-5">
      <AlertTriangle size={22} className="text-amber-600" />
      <h1 className="mt-3 text-xl font-semibold">This link didn&apos;t work</h1>
      <p className="mt-1 text-sm text-muted-foreground">It may have expired or been used already. Sign in and we&apos;ll send a fresh one.</p>
      <Button className="mt-4" render={<Link href={`/signin${carry}`} />} nativeButton={false}>Sign in</Button>
    </div>
  );
  return (
    <div className="spectrum-border rounded-xl p-6">
      <Check size={24} className="text-emerald-600" />
      <h1 className="mt-3 text-xl font-semibold">Email verified</h1>
      <p className="mt-1 text-sm text-muted-foreground">Thanks. Your address is confirmed, and you can reset your password with it if you ever need to.</p>
      <Button className="mt-4" render={<Link href={`/signin${carry}`} />} nativeButton={false}>Sign in to build your Prism</Button>
    </div>
  );
}

export default function VerifiedPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-14"><Suspense><Verified /></Suspense></main>
    </div>
  );
}
