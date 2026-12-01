import Image from "next/image";
import { removeHeroImageAction, saveHomeContentAction, setHeroImageAction } from "../../../content-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getHomeContent } from "@/modules/content/content";
import { ACCEPTED_IMAGE_TYPES } from "@/modules/media/images";

export const instant = false;

function TextField({ name, label, value, rows, max, optional }: { name: string; label: string; value: string; rows?: number; max: number; optional?: boolean }) {
  return (
    <div>
      <label htmlFor={name} className={ui.label}>
        {label}
      </label>
      {rows ? (
        <textarea id={name} name={name} rows={rows} maxLength={max} required={!optional} defaultValue={value} className={ui.input} />
      ) : (
        <input id={name} name={name} maxLength={max} required={!optional} defaultValue={value} className={ui.input} />
      )}
    </div>
  );
}

/** Content › Home page: the editable parts of the SRS 3.1 home sections. */
export default async function HomeContentPage() {
  await requireAdmin("content.edit");
  const home = await getHomeContent(db);
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Home page</h1>
      <p className="text-sm text-neutral-700">
        Categories, price ranges, featured products and new arrivals on the home page come from the catalogue and settings.
      </p>

      <section className={ui.card} aria-labelledby="texts">
        <h2 id="texts" className={ui.h2}>
          Texts
        </h2>
        <ActionForm action={saveHomeContentAction} submitLabel="Save texts" className="mt-4 space-y-4">
          <TextField name="announcement" label="Top bar (optional; the minimum enquiry value is added automatically)" value={home.announcement ?? ""} max={160} optional />
          <TextField name="heroKicker" label="Small label above the headline (optional)" value={home.heroKicker ?? ""} max={60} optional />
          <TextField name="heroHeadline" label="Banner headline (put *stars* around words to show them in italic)" value={home.heroHeadline} max={120} />
          <TextField name="heroText" label="Banner text" value={home.heroText} rows={2} max={400} />
          <TextField name="bulkTitle" label="Bulk and return gifts: title" value={home.bulkTitle} max={120} />
          <TextField name="bulkText" label="Bulk and return gifts: text" value={home.bulkText} rows={3} max={600} />
          <TextField name="whyTitle" label="Why section: title" value={home.whyTitle} max={120} />
          <div>
            <label htmlFor="whyPoints" className={ui.label}>
              Why section: points (one per line, up to 8; write Title: description)
            </label>
            <textarea id="whyPoints" name="whyPoints" rows={4} required defaultValue={home.whyPoints.join("\n")} className={ui.input} />
          </div>
        </ActionForm>
      </section>

      <section className={ui.card} aria-labelledby="banner-image">
        <h2 id="banner-image" className={ui.h2}>
          Banner image
        </h2>
        {home.heroImage ? (
          <div className="mt-3 flex flex-wrap items-start gap-4">
            <Image src={`/media/${home.heroImage.path}`} alt={home.heroImage.alt} width={240} height={160} unoptimized className="rounded-md object-cover" />
            <ActionForm action={removeHeroImageAction} submitLabel="Remove image" variant="danger" confirmText="Remove the banner image?" />
          </div>
        ) : (
          <p className="mt-1 text-sm text-neutral-700">No image: the banner shows text only.</p>
        )}
        <ActionForm action={setHeroImageAction} submitLabel="Upload image" resetOnSuccess className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-end">
          <div>
            <label htmlFor="image" className={ui.label}>
              New banner image (JPG, PNG or WebP, up to 5 MB)
            </label>
            <input id="image" name="image" type="file" required accept={ACCEPTED_IMAGE_TYPES} className={ui.input} />
          </div>
          <div>
            <label htmlFor="altText" className={ui.label}>
              Describe the image (alt text)
            </label>
            <input id="altText" name="altText" required maxLength={200} className={ui.input} />
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
