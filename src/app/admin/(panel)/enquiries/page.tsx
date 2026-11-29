import Link from "next/link";
import { ui } from "../../_ui/styles";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { requireAdmin } from "@/modules/auth/next";
import { rupees } from "@/modules/catalogue/format";
import { ENQUIRY_STATUS_LABEL, enquiryFiltersFrom, listEnquiries } from "@/modules/enquiries/admin";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  const actor = await requireAdmin("enquiries.view");
  const sp = await searchParams;
  const query = Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "page"));
  const filters = enquiryFiltersFrom((k) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined));
  const { rows, total, page, pageSize } = await listEnquiries(db, actor, filters);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => `?${new URLSearchParams({ ...query, page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={ui.h1}>Enquiries</h1>
        {can(actor, "enquiries.export") && (
          // a plain download link: the export uses exactly the filters on this page
          <a href={`/api/v1/admin/enquiries/export?${new URLSearchParams(query)}`} className={ui.secondary} download>
            Export CSV ({total})
          </a>
        )}
      </div>

      <form className={`${ui.card} grid gap-4 sm:grid-cols-5 sm:items-end`} aria-label="Search and filter enquiries">
        <div className="sm:col-span-2">
          <label htmlFor="q" className={ui.label}>
            Enquiry number or mobile
          </label>
          <input id="q" name="q" type="search" defaultValue={filters.q} className={ui.input} />
        </div>
        <div>
          <label htmlFor="status" className={ui.label}>
            Status
          </label>
          <select id="status" name="status" defaultValue={filters.status ?? ""} className={ui.input}>
            <option value="">All</option>
            {Object.entries(ENQUIRY_STATUS_LABEL).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="from" className={ui.label}>
            From
          </label>
          <input id="from" name="from" type="date" defaultValue={filters.from} className={ui.input} />
        </div>
        <div>
          <label htmlFor="to" className={ui.label}>
            To
          </label>
          <input id="to" name="to" type="date" defaultValue={filters.to} className={ui.input} />
        </div>
        <button type="submit" className={ui.secondary}>
          Search
        </button>
      </form>

      <section className={`${ui.card} overflow-x-auto`} aria-label="Enquiry list">
        <p className="text-sm text-neutral-700">
          {total} enquir{total === 1 ? "y" : "ies"}
        </p>
        <table className={`${ui.table} mt-3`}>
          <thead>
            <tr>
              <th className={ui.th}>Enquiry</th>
              <th className={ui.th}>Received</th>
              <th className={ui.th}>Customer</th>
              <th className={ui.th}>Items / value</th>
              <th className={ui.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className={ui.td}>
                  <Link href={`/admin/enquiries/${e.id}`} className={ui.link}>
                    {e.enquiryNumber}
                  </Link>
                  {e.type === "bulk" && <span className="block text-xs text-neutral-600">Bulk / return gift</span>}
                </td>
                <td className={ui.td}>{dateTime.format(e.createdAt)}</td>
                <td className={ui.td}>
                  {e.customerName}
                  <span className="block text-xs text-neutral-600">{e.mobile}</span>
                </td>
                <td className={ui.td}>{e.type === "bulk" ? "—" : `${e.items} · ${rupees(e.indicativeTotal ?? "0")}`}</td>
                <td className={ui.td}>{ENQUIRY_STATUS_LABEL[e.status]}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className={`${ui.td} text-neutral-600`}>
                  No enquiries match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
            {page > 1 && (
              <Link href={href(page - 1)} className={ui.link}>
                ← Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={href(page + 1)} className={ui.link}>
                Next →
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
