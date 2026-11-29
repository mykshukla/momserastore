import Link from "next/link";
import { retryAlertAction } from "../settings-actions";
import { ActionForm } from "../_ui/action-form";
import { ui } from "../_ui/styles";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { requireAdmin } from "@/modules/auth/next";
import { dashboardCounts, ENQUIRY_STATUS_LABEL } from "@/modules/enquiries/admin";
import { listFailedAlerts } from "@/modules/enquiries/notify";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <span className="block text-2xl font-semibold text-brand-deep-purple">{value}</span>
      <span className="text-sm text-neutral-700">{label}</span>
    </>
  );
  return <li className={`${ui.card} p-4`}>{href ? <Link href={href} className={`${ui.focus} block`}>{body}</Link> : body}</li>;
}

// SRS 6.1: counts, quick links and recent enquiries; each block only for those allowed to see it.
export default async function DashboardPage() {
  const actor = await requireAdmin();
  const [counts, failed] = await Promise.all([dashboardCounts(db, actor), can(actor, "enquiries.view") ? listFailedAlerts(db, actor) : []]);
  const { products, categories, enquiries } = counts;
  return (
    <div className="space-y-6">
      <div className={ui.card}>
        <h1 className={ui.h1}>Welcome, {actor.displayName}</h1>
        <p className="mt-2 text-sm text-neutral-700">You are logged in as {actor.roleName}.</p>
        <nav aria-label="Quick links" className="mt-4 flex flex-wrap gap-3">
          {can(actor, "products.edit") && (
            <Link href="/admin/catalogue/products/new" className={ui.primary}>
              Add product
            </Link>
          )}
          {can(actor, "categories.manage") && (
            <Link href="/admin/catalogue/categories" className={ui.secondary}>
              Add category
            </Link>
          )}
          {can(actor, "enquiries.view") && (
            <Link href="/admin/enquiries?status=new" className={ui.secondary}>
              Review new enquiries
            </Link>
          )}
        </nav>
      </div>
      {(enquiries || products || categories) && (
        <ul aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {enquiries && <Stat label="New enquiries" value={enquiries.new} href="/admin/enquiries?status=new" />}
          {enquiries && <Stat label="In progress" value={enquiries.pending} />}
          {products && <Stat label="Products" value={products.total} href="/admin/catalogue/products" />}
          {products && <Stat label="Published" value={products.published} href="/admin/catalogue/products?status=published" />}
          {products && <Stat label="Draft or inactive" value={products.draftOrInactive} />}
          {categories && <Stat label={`Categories (${categories.sub} sub)`} value={categories.top} />}
        </ul>
      )}
      {enquiries && enquiries.recent.length > 0 && (
        <section className={ui.card} aria-labelledby="recent">
          <h2 id="recent" className={ui.h2}>
            Recent enquiries
          </h2>
          <ul className="mt-2 divide-y divide-neutral-100 text-sm">
            {enquiries.recent.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                <Link href={`/admin/enquiries/${e.id}`} className={ui.link}>
                  {e.enquiryNumber} · {e.customerName}
                </Link>
                <span className="text-neutral-600">
                  {ENQUIRY_STATUS_LABEL[e.status]} · {dateTime.format(e.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {failed.length > 0 && (
        <section className={`${ui.card} border-amber-300`} aria-labelledby="unsent">
          <h2 id="unsent" className={ui.h2}>
            Enquiries whose email alert was not sent ({failed.length})
          </h2>
          <p className="mt-1 text-sm text-neutral-700">These enquiries are saved. Only the email to you did not go out.</p>
          <table className={`${ui.table} mt-3`}>
            <thead>
              <tr>
                <th className={ui.th}>Enquiry</th>
                <th className={ui.th}>Received</th>
                <th className={ui.th}>Reason</th>
                <th className={ui.th}>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {failed.map((f) => (
                <tr key={f.id}>
                  <td className={ui.td}>
                    <Link href={`/admin/enquiries/${f.id}`} className={ui.link}>
                      {f.enquiryNumber}
                    </Link>
                  </td>
                  <td className={ui.td}>{dateTime.format(f.createdAt)}</td>
                  <td className={`${ui.td} text-xs`}>
                    {f.notificationStatus === "not_configured" ? "No alert email set in Settings › Notifications." : f.notificationError}
                  </td>
                  <td className={ui.td}>
                    {can(actor, "enquiries.update") && <ActionForm action={retryAlertAction.bind(null, f.id)} submitLabel="Send again" variant="secondary" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
