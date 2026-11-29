import { saveBusinessDetailsAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getBusinessDetails } from "@/modules/settings/notifications";

export const instant = false;

/** Settings › Business details. S2.2 needs only the WhatsApp number; phone, email and address follow in S3.1. */
export default async function BusinessDetailsPage() {
  await requireAdmin("settings.business");
  const { whatsapp } = await getBusinessDetails(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Business details</h1>
      <section className={ui.card} aria-label="Business details">
        <ActionForm action={saveBusinessDetailsAction} submitLabel="Save" className="space-y-4">
          <div className="max-w-xs">
            <label htmlFor="whatsapp" className={ui.label}>
              Store WhatsApp number
            </label>
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={whatsapp ?? ""} aria-describedby="whatsapp-hint" className={ui.input} />
            <p id="whatsapp-hint" className={ui.hint}>
              Customers&apos; &quot;Ask on WhatsApp&quot; button opens a chat with this number. Leave blank to hide the button.
            </p>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
