import Link from "next/link";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { listLoginAttempts } from "@/modules/audit/audit";
import { requireAdmin } from "@/modules/auth/next";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });

export default async function LoginHistoryPage({ searchParams }: PageProps<"/admin/administrator/login-history">) {
  const actor = await requireAdmin("audit.view");
  const { rows, page, hasMore } = await listLoginAttempts(db, actor, Number((await searchParams).page) || 1);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Login history</h1>
      <section className={`${ui.card} overflow-x-auto`} aria-label="Login attempts">
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-700">No login attempts yet.</p>
        ) : (
          <table className={ui.table}>
            <thead>
              <tr>
                <th className={ui.th}>When</th>
                <th className={ui.th}>Username typed</th>
                <th className={ui.th}>Result</th>
                <th className={ui.th}>IP address</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${ui.td} whitespace-nowrap`}>{dateTime.format(r.createdAt)}</td>
                  <td className={ui.td}>{r.username}</td>
                  <td className={ui.td}>{r.success ? "Logged in" : <span className="text-red-800">Failed</span>}</td>
                  <td className={ui.td}>{r.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {page > 1 && (
            <Link href={`?page=${page - 1}`} className={ui.link}>
              ← Newer
            </Link>
          )}
          {hasMore && (
            <Link href={`?page=${page + 1}`} className={ui.link}>
              Older →
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
