import { saveEnquiryRulesAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { AVAILABILITY_LABEL } from "@/modules/catalogue/format";
import { getEnquiryRules } from "@/modules/settings/enquiry-rules";

export const instant = false;

/** Settings › Enquiry rules (SRS 2.1, 6.4, D-011). Changes apply to the next enquiry, no deployment. */
export default async function EnquiryRulesPage() {
  await requireAdmin("settings.enquiry_rules");
  const rules = await getEnquiryRules(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Enquiry rules</h1>
      <section className={ui.card} aria-label="Enquiry rules">
        <ActionForm action={saveEnquiryRulesAction} submitLabel="Save rules" className="space-y-5">
          <fieldset className="space-y-3">
            <legend className={ui.h2}>Minimum order value (MOV)</legend>
            <p className="text-sm text-neutral-700">
              The combined indicative value an Enquiry List must reach before it can be sent. Phone, WhatsApp and bulk enquiries are
              checked by your team.
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="movEnabled" defaultChecked={rules.movEnabled} className={ui.focus} /> Check the minimum order value
            </label>
            <div className="max-w-48">
              <label htmlFor="movAmount" className={ui.label}>
                Minimum order value (₹)
              </label>
              <input id="movAmount" name="movAmount" required inputMode="decimal" defaultValue={rules.movAmount} className={ui.input} />
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className={ui.h2}>Products that can&apos;t be enquired about</legend>
            <p className="text-sm text-neutral-700">Ticked availability statuses can&apos;t be added to an Enquiry List or sent.</p>
            {Object.entries(AVAILABILITY_LABEL).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="blocked"
                  value={value}
                  defaultChecked={(rules.blockedAvailability as string[]).includes(value)}
                  className={ui.focus}
                />{" "}
                {label}
              </label>
            ))}
          </fieldset>
        </ActionForm>
      </section>
    </div>
  );
}
