import Link from "next/link";
import { notFound } from "next/navigation";
import { savePageAction } from "../../../../content-actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getPage, PAGES, type PageSlug } from "@/modules/content/content";

export const instant = false;

export default async function EditPagePage({ params }: PageProps<"/admin/content/pages/[slug]">) {
  await requireAdmin("content.edit");
  const slug = (await params).slug;
  if (!(slug in PAGES)) notFound();
  const page = await getPage(db, slug as PageSlug);
  return (
    <div className="space-y-6">
      <Link href="/admin/content/pages" className={`${ui.link} text-sm`}>
        ← Pages
      </Link>
      <h1 className={ui.h1}>{page.title}</h1>
      <section className={ui.card} aria-label="Edit page">
        <ActionForm action={savePageAction.bind(null, slug as PageSlug)} submitLabel="Save page" className="space-y-4">
          <div>
            <label htmlFor="title" className={ui.label}>
              Title
            </label>
            <input id="title" name="title" required maxLength={100} defaultValue={page.title} className={ui.input} />
          </div>
          <div>
            <label htmlFor="body" className={ui.label}>
              Page text
            </label>
            <textarea id="body" name="body" rows={16} required maxLength={20000} defaultValue={page.body} aria-describedby="body-hint" className={`${ui.input} font-mono`} />
            <p id="body-hint" className={ui.hint}>
              Leave a blank line between paragraphs. Start a line with &quot;## &quot; for a heading, or &quot;- &quot; for a bullet point.
            </p>
          </div>
        </ActionForm>
        <p className="mt-3 text-sm">
          <a href={PAGES[slug as PageSlug].path} target="_blank" rel="noopener noreferrer" className={ui.link}>
            View the page on the website
          </a>
        </p>
      </section>
    </div>
  );
}
