import { FilterSelect, listParams, Pager, Toolbar } from "../../../_ui/data-table";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { listLoginAttempts } from "@/modules/audit/audit";
import { requireAdmin } from "@/modules/auth/next";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });

export default async function LoginHistoryPage({ searchParams }: PageProps<"/admin/administrator/login-history">) {
  const actor = await requireAdmin("audit.view");
  const sp = await searchParams;
  const { get, page: p, pageSize: size } = listParams(sp);
  const result = get("result") === "success" || get("result") === "failed" ? (get("result") as "success" | "failed") : undefined;
  const { rows, total, page, pageSize } = await listLoginAttempts(db, actor, { q: get("q"), result, page: p, pageSize: size });

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Login history</h1>
      <section className={`${ui.card} space-y-4 overflow-x-auto`} aria-label="Login attempts">
        <Toolbar label="Search login history" search={get("q")} searchLabel="Search username or IP address" clearHref="/admin/administrator/login-history">
          <FilterSelect
            id="result"
            label="Result"
            value={get("result")}
            options={[
              ["success", "Logged in"],
              ["failed", "Failed"],
            ]}
          />
        </Toolbar>
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-700">No login attempts match.</p>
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
        <Pager total={total} page={page} pageSize={pageSize} sp={sp} />
      </section>
    </div>
  );
}
