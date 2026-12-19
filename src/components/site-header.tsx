"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { backend, backendConfigured } from "@/lib/backend";

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">UP</span>
      Universal Portfolio
    </Link>
  );
}

export function SiteHeader() {
  const [user, setUser] = useState<{ email: string } | null | undefined>(backendConfigured ? undefined : null);
  useEffect(() => {
    if (!backendConfigured) return;
    backend().auth.getSession().then(({ data }) => setUser((data?.session?.user as { email: string }) ?? null)).catch(() => setUser(null));
  }, []);
  return (
    <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Logo />
        <nav className="ml-auto flex items-center gap-1 text-sm">
          <Link href="/#templates" className="hidden rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground sm:block">Templates</Link>
          <Link href="/editor" className="hidden rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground sm:block">Try the editor</Link>
          {user ? (
            <Button size="sm" render={<Link href="/dashboard" />} nativeButton={false}>Dashboard</Button>
          ) : user === null ? (
            <>
              <Button size="sm" variant="ghost" render={<Link href="/signin" />} nativeButton={false}>Sign in</Button>
              <Button size="sm" render={<Link href="/signup" />} nativeButton={false}>Create account</Button>
            </>
          ) : <span className="h-7 w-24" />}
        </nav>
      </div>
    </header>
  );
}
