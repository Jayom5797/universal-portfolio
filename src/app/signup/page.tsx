import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <AuthShell heading="Build your Prism" lead="An account saves your Prism to the cloud, lets you upload files and publish your Prism Profile.">
      <Suspense><AuthForm mode="signup" /></Suspense>
    </AuthShell>
  );
}
