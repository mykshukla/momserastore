import type { Metadata } from "next";
import Link from "next/link";
import { loginAction } from "../actions";
import { ActionForm } from "../_ui/action-form";
import { AuthCard } from "../_ui/auth-card";
import { PasswordInput } from "../_ui/password-input";
import { ui } from "../_ui/styles";

export const metadata: Metadata = { title: { absolute: "Admin login · Mom's Era Store" }, robots: { index: false } };
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const reset = (await searchParams).reset === "1";
  return (
    <AuthCard title="Admin login">
      {reset && (
        <p role="status" className="mt-4 rounded-md bg-green-50 p-3 text-sm text-green-900">
          Password changed. Log in with your new password.
        </p>
      )}
      <ActionForm action={loginAction} submitLabel="Log in" className="mt-6 space-y-4 [&>button]:w-full">
        <div>
          <label htmlFor="username" className={ui.label}>
            Username
          </label>
          <input id="username" name="username" autoComplete="username" required className={ui.input} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className={ui.label}>
              Password
            </label>
            <Link href="/admin/forgot-password" className={`${ui.link} text-sm`}>
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="password" name="password" autoComplete="current-password" required />
        </div>
      </ActionForm>
    </AuthCard>
  );
}
