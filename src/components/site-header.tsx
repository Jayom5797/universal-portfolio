"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PrismMark, PrismWordmark } from "@/components/brand/prism-mark";
import { backend, backendConfigured } from "@/lib/backend";

export function Logo() {
  return (
    <Link href="/" aria-label="Prism home"><PrismWordmark /></Link>
  );
}

/**
 * Site header. `tone="dark"` is the landing page version, measured from the Tigranz reference: a fixed 72px
 * bar on #090a0c, 16px 40px padding, the logo left and lowercase text links right. The default is the light app header.
 */
export function SiteHeader({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [user, setUser] = useState<{ email: string } | null | undefined>(backendConfigured ? undefined : null);
  useEffect(() => {
    if (!backendConfigured) return;
    backend().auth.getSession().then(({ data }) => setUser((data?.session?.user as { email: string }) ?? null)).catch(() => setUser(null));
  }, []);

  if (tone === "dark") {
    const link = "rounded-md px-1.5 py-2 text-base font-semibold lowercase text-white underline-offset-4 hover:underline";
    return (
      <header className="fixed inset-x-0 top-0 z-50 h-[72px] bg-[#090a0c]">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-5 py-4 min-[809px]:px-10">
          {/* Below 480px the PRISM letters and three links do not fit in one row, so the bar shows the mark only. */}
          <Link href="/" aria-label="Prism home" className="shrink-0 rounded-md">
            <PrismMark size={36} className="min-[480px]:hidden" />
            <span className="hidden min-[480px]:block"><PrismWordmark size={40} tone="dark" /></span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-2 min-[480px]:gap-4 min-[1280px]:gap-6">
            <Link href="/#templates" className={link}>templates</Link>
            <Link href="/editor" className={link}>builder</Link>
            {user ? <Link href="/dashboard" className={link}>your prisms</Link> : user === null ? <Link href="/signin" className={link}>sign in</Link> : <span className="h-5 w-14" />}
          </nav>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-20 bg-background">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Logo />
        <nav className="ml-auto flex items-center gap-1 text-sm">
          <Link href="/#templates" className="hidden rounded-md px-2.5 py-1.5 text-foreground underline-offset-4 hover:underline sm:block">Prism Templates</Link>
          <Link href="/editor" className="hidden rounded-md px-2.5 py-1.5 text-foreground underline-offset-4 hover:underline sm:block">Prism Builder</Link>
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
