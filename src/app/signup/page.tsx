import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">Build your Prism</h1>
        <p className="mb-6 text-sm text-muted-foreground">An account saves your Prism to the cloud, lets you upload files and publish your Prism Profile.</p>
        <Suspense><AuthForm mode="signup" /></Suspense>
      </main>
    </div>
  );
}
