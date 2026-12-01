import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { changePasswordAction } from "../actions";
import { ActionForm } from "../_ui/action-form";
import { ui } from "../_ui/styles";
import { getCurrentAdmin } from "@/modules/auth/next";
import { PASSWORD_MIN_LENGTH } from "@/modules/auth/password";

export const metadata: Metadata = { title: { absolute: "Change password · Mom's Era admin" }, robots: { index: false } };
// Reads the session cookie on every request; the admin panel does not need instant navigation.
export const instant = false;

export default async function ChangePasswordPage() {
  // Open to a user with a temporary password, so not requireAdmin().
  const actor = await getCurrentAdmin();
  if (!actor) redirect("/admin/login");
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-blush px-4 py-12">
      <div className={`${ui.card} w-full max-w-sm`}>
        <h1 className={ui.h1}>Change your password</h1>
        {actor.mustChangePassword && (
          <p className="mt-2 text-sm text-neutral-700">You are using a temporary password. Choose your own to continue.</p>
        )}
        <ActionForm action={changePasswordAction} submitLabel="Save new password" className="mt-6 space-y-4">
          <div>
            <label htmlFor="currentPassword" className={ui.label}>
              Current password
            </label>
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={ui.input} />
          </div>
          <div>
            <label htmlFor="newPassword" className={ui.label}>
              New password
            </label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              required
              aria-describedby="newPasswordHint"
              className={ui.input}
            />
            <p id="newPasswordHint" className={ui.hint}>
              At least {PASSWORD_MIN_LENGTH} characters.
            </p>
          </div>
          <div>
            <label htmlFor="confirmPassword" className={ui.label}>
              New password again
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              required
              className={ui.input}
            />
          </div>
        </ActionForm>
      </div>
    </main>
  );
}
