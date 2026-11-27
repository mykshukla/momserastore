import Link from "next/link";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { listAudit, listAuditActors, listAuditAreas } from "@/modules/audit/audit";
import { requireAdmin } from "@/modules/auth/next";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function ActivityLogPage({ searchParams }: PageProps<"/admin/administrator/activity-log">) {
  const actor = await requireAdmin("audit.view");
  const sp = await searchParams;
  const filters = {
    userId: Number(sp.user) || undefined,
    area: typeof sp.area === "string" && sp.area ? sp.area : undefined,
    from: isDate(sp.from) ? sp.from : undefined,
    to: isDate(sp.to) ? sp.to : undefined,
    page: Number(sp.page) || 1,
  };
  const [{ rows, page, hasMore }, actors, areas] = await Promise.all([
    listAudit(db, actor, filters),
    listAuditActors(db, actor),
    listAuditAreas(db, actor),
  ]);
  const pageHref = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...sp, page: String(p) }).filter(([, v]) => typeof v === "string") as [string, string][]);
    return `?${q}`;
  };

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Activity log</h1>

      <form className={`${ui.card} grid gap-4 sm:grid-cols-5 sm:items-end`} aria-label="Filter activity">
        <div>
          <label htmlFor="user" className={ui.label}>
            Who
          </label>
          <select id="user" name="user" defaultValue={filters.userId ?? ""} className={ui.input}>
            <option value="">Everyone</option>
            {actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="area" className={ui.label}>
            Area
          </label>
          <select id="area" name="area" defaultValue={filters.area ?? ""} className={ui.input}>
            <option value="">All</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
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
          Filter
        </button>
      </form>

      <section className={`${ui.card} overflow-x-auto`} aria-label="Activity">
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-700">No activity matches these filters.</p>
        ) : (
          <table className={ui.table}>
            <thead>
              <tr>
                <th className={ui.th}>When</th>
                <th className={ui.th}>Who</th>
                <th className={ui.th}>What</th>
                <th className={ui.th}>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${ui.td} whitespace-nowrap`}>{dateTime.format(r.createdAt)}</td>
                  <td className={ui.td}>{r.actor ?? "System"}</td>
                  <td className={ui.td}>
                    {r.action}
                    {r.entityId && <span className="block text-xs text-neutral-600">#{r.entityId}</span>}
                  </td>
                  <td className={ui.td}>
                    {(r.before != null || r.after != null) && (
                      <details>
                        <summary className={`cursor-pointer text-xs ${ui.link}`}>Before and after</summary>
                        <pre className="mt-1 max-w-md overflow-x-auto whitespace-pre-wrap text-xs">
                          {JSON.stringify({ before: r.before, after: r.after }, null, 2)}
                        </pre>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className={ui.link}>
              ← Newer
            </Link>
          )}
          {hasMore && (
            <Link href={pageHref(page + 1)} className={ui.link}>
              Older →
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
