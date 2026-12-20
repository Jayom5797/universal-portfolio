import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Sign in to Prism</h1>
        <Suspense><AuthForm mode="signin" /></Suspense>
      </main>
    </div>
  );
}
