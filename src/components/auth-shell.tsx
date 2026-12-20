import Link from "next/link";
import { X } from "lucide-react";
import { PrismMark } from "@/components/brand/prism-mark";

/**
 * Sign-in and sign-up shell: one centered column on paper with a soft brand glow behind the form.
 * The close link goes home. The page's form goes in children.
 */
export function AuthShell({ heading, lead, children }: { heading: string; lead: string; children: React.ReactNode }) {
  return (
    <main className="auth-stage relative flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <Link
        href="/"
        aria-label="Back to the Prism home page"
        className="absolute left-4 top-4 grid size-11 place-items-center rounded-full border bg-card text-foreground transition-colors hover:bg-foreground hover:text-background sm:left-6 sm:top-6"
      >
        <X size={18} />
      </Link>
      <div className="w-full max-w-sm text-center">
        <PrismMark size={44} className="mx-auto" />
        <h1 className="font-heading mt-6 text-4xl font-medium tracking-tight">{heading}</h1>
        <p className="mb-8 mt-2 text-sm leading-relaxed text-muted-foreground">{lead}</p>
        <div className="text-left">{children}</div>
      </div>
    </main>
  );
}
