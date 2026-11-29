import { saveSecuritySettingsAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getSecuritySettings } from "@/modules/settings/security";

export const instant = false;

const FIELDS = [
  ["sessionHours", "Stay logged in for (hours)", "1 to 168. After this, everyone logs in again.", 1, 168],
  ["maxFailedAttempts", "Failed logins before lockout", "3 to 20 wrong passwords, per username or per connection.", 3, 20],
  ["lockoutMinutes", "Lockout length (minutes)", "5 to 1440.", 5, 1440],
  ["enquiryLimit", "Enquiries per connection per 10 minutes", "1 to 1000. Stops spam on the enquiry forms.", 1, 1000],
] as const;

/** Settings › Security (D-006): the login and spam limits. */
export default async function SecurityPage() {
  await requireAdmin("settings.security");
  const s = await getSecuritySettings(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Security</h1>
      <section className={ui.card} aria-label="Security settings">
        <ActionForm action={saveSecuritySettingsAction} submitLabel="Save" className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([name, label, hint, min, max]) => (
            <div key={name}>
              <label htmlFor={name} className={ui.label}>
                {label}
              </label>
              <input id={name} name={name} type="number" min={min} max={max} step={1} required defaultValue={s[name]} aria-describedby={`${name}-hint`} className={ui.input} />
              <p id={`${name}-hint`} className={ui.hint}>
                {hint}
              </p>
            </div>
          ))}
        </ActionForm>
      </section>
    </div>
  );
}
