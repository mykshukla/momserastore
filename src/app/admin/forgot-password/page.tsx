import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "../actions";
import { ActionForm } from "../_ui/action-form";
import { AuthCard } from "../_ui/auth-card";
import { ui } from "../_ui/styles";

export const metadata: Metadata = { title: { absolute: "Forgot password · Mom's Era Store" }, robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Forgot password">
      <p className="mt-3 text-center text-sm text-neutral-700">Enter your username or email. We&apos;ll email you a link to choose a new password.</p>
      <ActionForm action={forgotPasswordAction} submitLabel="Send reset link" className="mt-6 space-y-4 [&>button]:w-full">
        <div>
          <label htmlFor="login" className={ui.label}>
            Username or email
          </label>
          <input id="login" name="login" autoComplete="username" required maxLength={200} className={ui.input} />
        </div>
      </ActionForm>
      <p className="mt-4 text-sm text-neutral-700">No email on your account? Ask an Owner to reset your password.</p>
      <Link href="/admin/login" className={`${ui.link} mt-4 inline-block text-sm`}>
        ← Back to login
      </Link>
    </AuthCard>
  );
}
