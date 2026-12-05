import type { Metadata } from "next";
import Link from "next/link";
import { resetPasswordByLinkAction } from "../actions";
import { ActionForm } from "../_ui/action-form";
import { AuthCard } from "../_ui/auth-card";
import { PasswordInput } from "../_ui/password-input";
import { ui } from "../_ui/styles";
import { db } from "@/db";
import { resetLinkIsValid } from "@/modules/auth/password-reset";

export const metadata: Metadata = { title: { absolute: "Choose a new password · Mom's Era Store" }, robots: { index: false }, referrer: "no-referrer" };
export const instant = false;

export default async function ResetPasswordPage({ searchParams }: PageProps<"/admin/reset-password">) {
  const token = (await searchParams).token;
  const valid = typeof token === "string" && token.length <= 100 && (await resetLinkIsValid(db, token));
  return (
    <AuthCard title="Choose a new password">
      {valid ? (
        <ActionForm action={resetPasswordByLinkAction.bind(null, token)} submitLabel="Save new password" className="mt-6 space-y-4 [&>button]:w-full">
          <div>
            <label htmlFor="newPassword" className={ui.label}>
              New password <span className="font-normal text-neutral-600">(at least 10 characters)</span>
            </label>
            <PasswordInput id="newPassword" name="newPassword" required minLength={10} autoComplete="new-password" />
          </div>
          <div>
            <label htmlFor="confirmPassword" className={ui.label}>
              Confirm new password
            </label>
            <PasswordInput id="confirmPassword" name="confirmPassword" required minLength={10} autoComplete="new-password" />
          </div>
        </ActionForm>
      ) : (
        <div className="mt-4 space-y-4 text-sm text-neutral-800">
          <p role="alert">This link has expired or was already used.</p>
          <Link href="/admin/forgot-password" className={ui.primary}>
            Ask for a new link
          </Link>
        </div>
      )}
      <Link href="/admin/login" className={`${ui.link} mt-4 block text-sm`}>
        ← Back to login
      </Link>
    </AuthCard>
  );
}
