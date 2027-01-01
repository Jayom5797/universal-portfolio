import { AuthShell } from "@/components/auth-shell";
import { ResetForm } from "@/components/reset-forms";

export const metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default function ResetPasswordPage() {
  return (
    <AuthShell heading="Choose a new password" lead="Pick a password you have not used elsewhere.">
      <ResetForm />
    </AuthShell>
  );
}
