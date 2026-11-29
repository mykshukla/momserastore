import { saveBusinessDetailsAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getBusinessDetails } from "@/modules/settings/notifications";

export const instant = false;

/** Settings › Business details (SRS 6.4): shown in the site header, footer and Contact Us page. */
export default async function BusinessDetailsPage() {
  await requireAdmin("settings.business");
  const b = await getBusinessDetails(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Business details</h1>
      <section className={ui.card} aria-label="Business details">
        <ActionForm action={saveBusinessDetailsAction} submitLabel="Save" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="whatsapp" className={ui.label}>
                Store WhatsApp number
              </label>
              <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={b.whatsapp ?? ""} aria-describedby="whatsapp-hint" className={ui.input} />
              <p id="whatsapp-hint" className={ui.hint}>
                10-digit Indian mobile. Used for &quot;WhatsApp us&quot; and &quot;Ask on WhatsApp&quot;. Blank hides them.
              </p>
            </div>
            <div>
              <label htmlFor="phone" className={ui.label}>
                Phone
              </label>
              <input id="phone" name="phone" type="tel" maxLength={30} defaultValue={b.phone ?? ""} className={ui.input} />
            </div>
            <div>
              <label htmlFor="email" className={ui.label}>
                Business email
              </label>
              <input id="email" name="email" type="email" maxLength={200} defaultValue={b.email ?? ""} className={ui.input} />
            </div>
            <div>
              <label htmlFor="address" className={ui.label}>
                Address
              </label>
              <textarea id="address" name="address" rows={3} maxLength={300} defaultValue={b.address ?? ""} className={ui.input} />
            </div>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
