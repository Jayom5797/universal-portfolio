"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PrismWordmark } from "@/components/brand/prism-mark";
import { backend, backendConfigured } from "@/lib/backend";

export function Logo() {
  return (
    <Link href="/" aria-label="Prism home"><PrismWordmark /></Link>
  );
}

export function SiteHeader() {
  const [user, setUser] = useState<{ email: string } | null | undefined>(backendConfigured ? undefined : null);
  useEffect(() => {
    if (!backendConfigured) return;
    backend().auth.getSession().then(({ data }) => setUser((data?.session?.user as { email: string }) ?? null)).catch(() => setUser(null));
  }, []);
  return (
    <header className="sticky top-0 z-20 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Logo />
        <nav className="ml-auto flex items-center gap-1 text-sm">
          <Link href="/#templates" className="hidden rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground sm:block">Prism Templates</Link>
          <Link href="/editor" className="hidden rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground sm:block">Prism Builder</Link>
          {user ? (
            <Button size="sm" render={<Link href="/dashboard" />} nativeButton={false}>Your Prism Portfolios</Button>
          ) : user === null ? (
            <>
              <Button size="sm" variant="ghost" render={<Link href="/signin" />} nativeButton={false}>Sign in</Button>
              <Button size="sm" render={<Link href="/signup" />} nativeButton={false}>Build your Prism</Button>
            </>
          ) : <span className="h-7 w-24" />}
        </nav>
      </div>
      <div className="spectrum-rule" />
    </header>
  );
}
