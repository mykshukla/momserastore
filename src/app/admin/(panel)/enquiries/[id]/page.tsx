import Link from "next/link";
import { notFound } from "next/navigation";
import { addRemarkAction, changeEnquiryStatusAction } from "../../../enquiry-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import { requireAdmin } from "@/modules/auth/next";
import { rupees } from "@/modules/catalogue/format";
import { ENQUIRY_STATUS_LABEL, getEnquiry } from "@/modules/enquiries/admin";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  const actor = await requireAdmin("enquiries.view");
  const e = await getEnquiry(db, actor, Number((await params).id)).catch((err) => {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  });
  const canUpdate = can(actor, "enquiries.update");
  const fullContact = can(actor, "enquiries.view_contact");
  const details: [string, string | null][] = [
    ["Name", e.customerName],
    ["Mobile", e.mobile],
    ["Email", e.email],
    ["City", e.city],
    ["Wants offers on WhatsApp", e.marketingConsent ? "Yes" : "No"],
    ["Received", dateTime.format(e.createdAt)],
    ["Email alert", { pending: "Sending…", sent: "Sent", failed: `Not sent: ${e.notificationError}`, not_configured: "Not sent: no alert email set" }[e.notificationStatus]],
  ];
  if (e.type === "bulk") {
    details.push(
      ["Occasion", e.occasion],
      ["Products / category", e.bulkProductOrCategory],
      ["Quantity", e.bulkQuantity === null ? null : String(e.bulkQuantity)],
      ["Event date", e.eventDate],
      ["Budget per gift", e.budgetPerGift && rupees(e.budgetPerGift)],
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/enquiries" className={`${ui.link} text-sm`}>
        ← Enquiries
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={ui.h1}>Enquiry {e.enquiryNumber}</h1>
        <span className="rounded-full bg-brand-blush px-2 py-0.5 text-xs font-medium text-brand-deep-purple">{ENQUIRY_STATUS_LABEL[e.status]}</span>
        {e.type === "bulk" && <span className="text-sm text-neutral-600">Bulk / return gift</span>}
      </div>

      <section className={ui.card} aria-labelledby="customer">
        <h2 id="customer" className={ui.h2}>
          Customer
        </h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-neutral-600">{label}</dt>
              <dd>{value ?? "—"}</dd>
            </div>
          ))}
        </dl>
        {!fullContact && <p className={`${ui.hint} mt-2`}>Full mobile number and email need the &quot;See full mobile number and email&quot; right.</p>}
        {e.message && (
          <div className="mt-4">
            <h3 className="text-sm font-medium">Message</h3>
            <p className="mt-1 whitespace-pre-line text-sm">{e.message}</p>
          </div>
        )}
      </section>

      {e.type === "list" && (
        <section className={`${ui.card} overflow-x-auto`} aria-labelledby="items">
          <h2 id="items" className={ui.h2}>
            Products asked about
          </h2>
          <table className={`${ui.table} mt-3`}>
            <thead>
              <tr>
                <th className={ui.th}>Product</th>
                <th className={ui.th}>Price then</th>
                <th className={ui.th}>Quantity</th>
                <th className={ui.th}>Line value</th>
              </tr>
            </thead>
            <tbody>
              {e.items.map((i) => (
                <tr key={i.id}>
                  <td className={ui.td}>
                    {i.productNameSnapshot}
                    {i.variantLabelSnapshot && <span className="block text-xs text-neutral-600">{i.variantLabelSnapshot}</span>}
                    <span className="block text-xs text-neutral-600">Product ID {i.productId}</span>
                  </td>
                  <td className={ui.td}>{rupees(i.unitPriceSnapshot)}</td>
                  <td className={ui.td}>{i.quantity}</td>
                  <td className={ui.td}>{rupees(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm font-medium">Combined indicative value: {rupees(e.indicativeTotal ?? "0")}</p>
          <p className={ui.hint}>Prices as they were when the enquiry was sent. Not a final payable amount.</p>
        </section>
      )}

      <section className={ui.card} aria-labelledby="follow-up">
        <h2 id="follow-up" className={ui.h2}>
          Follow-up
        </h2>
        {canUpdate && (
          <ActionForm action={changeEnquiryStatusAction.bind(null, e.id)} submitLabel="Save status" variant="secondary" className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="status" className={ui.label}>
                Status
              </label>
              <select id="status" name="status" defaultValue={e.status} className={ui.input}>
                {Object.entries(ENQUIRY_STATUS_LABEL).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </ActionForm>
        )}
        <h3 className="mt-5 text-sm font-medium">Internal remarks</h3>
        {e.remarks.length === 0 ? (
          <p className="mt-1 text-sm text-neutral-600">No remarks yet.</p>
        ) : (
          <ol className="mt-2 space-y-3">
            {e.remarks.map((r) => (
              <li key={r.id} className="border-l-2 border-brand-light-purple pl-3 text-sm">
                <p className="whitespace-pre-line">{r.remark}</p>
                <p className="text-xs text-neutral-600">
                  {r.author}, {dateTime.format(r.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        )}
        {canUpdate && (
          <ActionForm action={addRemarkAction.bind(null, e.id)} submitLabel="Add remark" variant="secondary" resetOnSuccess className="mt-4 space-y-2">
            <label htmlFor="remark" className={ui.label}>
              New remark (only staff see this)
            </label>
            <textarea id="remark" name="remark" rows={3} maxLength={2000} required className={ui.input} />
          </ActionForm>
        )}
      </section>
    </div>
  );
}
