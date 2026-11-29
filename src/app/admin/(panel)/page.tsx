import { retryAlertAction } from "../settings-actions";
import { ActionForm } from "../_ui/action-form";
import { ui } from "../_ui/styles";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { requireAdmin } from "@/modules/auth/next";
import { listFailedAlerts } from "@/modules/enquiries/notify";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

// The SRS 6.1 dashboard (counts and quick links) is built in S2.3. S2.2 adds unsent enquiry alerts (CLAUDE.md rule 7).
export default async function DashboardPage() {
  const actor = await requireAdmin();
  const failed = can(actor, "enquiries.view") ? await listFailedAlerts(db, actor) : [];
  return (
    <div className="space-y-6">
      <div className={ui.card}>
        <h1 className={ui.h1}>Welcome, {actor.displayName}</h1>
        <p className="mt-2 text-sm text-neutral-700">You are logged in as {actor.roleName}.</p>
      </div>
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
                  <td className={ui.td}>{f.enquiryNumber}</td>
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
