import { saveNotificationSettingsAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getNotificationSettings } from "@/modules/settings/notifications";

export const instant = false;

/** Settings › Notifications (D-013). The mail server login is a secret, so it lives in SMTP_URL, not here. */
export default async function NotificationsPage() {
  await requireAdmin("settings.notifications");
  const { alertEmail } = await getNotificationSettings(db);
  const smtpReady = Boolean(process.env.SMTP_URL);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Notifications</h1>
      <section className={ui.card} aria-label="New-enquiry alert">
        <ActionForm action={saveNotificationSettingsAction} submitLabel="Save" className="space-y-4">
          <div className="max-w-md">
            <label htmlFor="alertEmail" className={ui.label}>
              Send new-enquiry alerts to (email)
            </label>
            <input id="alertEmail" name="alertEmail" type="email" defaultValue={alertEmail ?? ""} aria-describedby="alertEmail-hint" className={ui.input} />
            <p id="alertEmail-hint" className={ui.hint}>
              Leave blank to switch email alerts off. Enquiries are always saved and listed on the dashboard either way.
            </p>
          </div>
        </ActionForm>
        <p className={`mt-4 text-sm ${smtpReady ? "text-green-800" : "text-amber-800"}`}>
          {smtpReady
            ? "Mail server: set up."
            : "Mail server: not set up yet. Your developer adds it to the server settings (SMTP_URL); until then alerts show on the dashboard."}
        </p>
      </section>
    </div>
  );
}
