import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "@/components/reset-forms";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell heading="Forgot your password?" lead="Enter the email you signed up with. We send a link to choose a new password.">
      <ForgotForm />
    </AuthShell>
  );
}
