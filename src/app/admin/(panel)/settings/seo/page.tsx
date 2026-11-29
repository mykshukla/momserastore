import { saveSeoSettingsAction } from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getSeoSettings } from "@/modules/seo/seo";

export const instant = false;

/** Settings › SEO and social. Product, category and page descriptions come from their own text. */
export default async function SeoPage() {
  await requireAdmin("settings.seo");
  const { siteDescription } = await getSeoSettings(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>SEO and social</h1>
      <section className={ui.card} aria-label="SEO settings">
        <ActionForm action={saveSeoSettingsAction} submitLabel="Save" className="space-y-4">
          <div className="max-w-xl">
            <label htmlFor="siteDescription" className={ui.label}>
              Site description
            </label>
            <textarea id="siteDescription" name="siteDescription" rows={3} minLength={20} maxLength={160} required defaultValue={siteDescription} aria-describedby="siteDescription-hint" className={ui.input} />
            <p id="siteDescription-hint" className={ui.hint}>
              Shown by search engines and when a link to the home page, All products or other list pages is shared. Up to 160 characters.
              Product, category and page descriptions come from their own text.
            </p>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
