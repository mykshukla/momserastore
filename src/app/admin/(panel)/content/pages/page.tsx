import Link from "next/link";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { getPage, PAGES, type PageSlug } from "@/modules/content/content";

export const instant = false;

export default async function PagesPage() {
  await requireAdmin("content.edit");
  const slugs = Object.keys(PAGES) as PageSlug[];
  const pages = await Promise.all(slugs.map(async (slug) => ({ slug, ...(await getPage(db, slug)) })));
  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Pages</h1>
      <section className={ui.card} aria-label="All pages">
        <table className={ui.table}>
          <thead>
            <tr>
              <th className={ui.th}>Page</th>
              <th className={ui.th}>Web address</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.slug}>
                <td className={ui.td}>
                  <Link href={`/admin/content/pages/${p.slug}`} className={ui.link}>
                    {p.title}
                  </Link>
                </td>
                <td className={ui.td}>
                  <a href={PAGES[p.slug].path} target="_blank" rel="noopener noreferrer" className={ui.link}>
                    {PAGES[p.slug].path}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
