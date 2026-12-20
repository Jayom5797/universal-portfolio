import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell heading="Sign in to Prism" lead="Use the email you signed up with to open your Prism Portfolios.">
      <Suspense><AuthForm mode="signin" /></Suspense>
    </AuthShell>
  );
}
