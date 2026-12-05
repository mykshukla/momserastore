import Link from "next/link";
import { deleteUserAction, setUserStatusAction } from "../../../actions";
import { ActionForm } from "../../../_ui/action-form";
import { FilterSelect, listParams, Pager, Toolbar } from "../../../_ui/data-table";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";
import { listUserCities, listUsers } from "@/modules/auth/users";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const showMobile = (m: string) => `${m.slice(3, 8)} ${m.slice(8)}`;

export default async function UsersPage({ searchParams }: PageProps<"/admin/administrator/users">) {
  const actor = await requireAdmin("users.manage");
  const sp = await searchParams;
  const { get, page, pageSize } = listParams(sp);
  const status = get("status") === "active" || get("status") === "inactive" ? (get("status") as "active" | "inactive") : undefined;
  const [{ rows, total }, roles, cities] = await Promise.all([
    listUsers(db, actor, { q: get("q"), roleId: Number(get("role")) || undefined, status, city: get("city") || undefined, page, pageSize }),
    listRoles(db, actor),
    listUserCities(db, actor),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={ui.h1}>Users</h1>
        <span className="text-sm text-neutral-600">
          {total} user{total === 1 ? "" : "s"}
        </span>
        <Link href="/admin/administrator/users/new" className={`${ui.primary} ml-auto`}>
          + Add user
        </Link>
      </div>

      <section className={`${ui.card} space-y-4`} aria-label="User list">
        <Toolbar label="Search and filter users" search={get("q")} searchLabel="Search users" clearHref="/admin/administrator/users">
          <FilterSelect id="role" label="Role" value={get("role")} options={roles.map((r) => [String(r.id), r.name])} />
          <FilterSelect
            id="status"
            label="Status"
            value={get("status")}
            options={[
              ["active", "Active"],
              ["inactive", "Deactivated"],
            ]}
          />
          <FilterSelect id="city" label="City" value={get("city")} options={cities.map((c) => [c, c])} />
        </Toolbar>

        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead>
              <tr>
                <th className={ui.th}>User</th>
                <th className={ui.th}>Mobile / email</th>
                <th className={ui.th}>City</th>
                <th className={ui.th}>Role</th>
                <th className={ui.th}>Last login</th>
                <th className={ui.th}>Status</th>
                <th className={ui.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className={ui.td}>
                    <Link href={`/admin/administrator/users/${u.id}`} className={`${ui.link} font-medium`}>
                      {u.displayName}
                    </Link>
                    <span className="block text-xs text-neutral-600">{u.username}</span>
                  </td>
                  <td className={ui.td}>
                    {u.mobile ? showMobile(u.mobile) : "—"}
                    {u.email && <span className="block text-xs text-neutral-600">{u.email}</span>}
                  </td>
                  <td className={ui.td}>{[u.city, u.state].filter(Boolean).join(", ") || "—"}</td>
                  <td className={ui.td}>{u.roleName}</td>
                  <td className={ui.td}>{u.lastLoginAt ? dateTime.format(u.lastLoginAt) : "Never"}</td>
                  <td className={ui.td}>
                    <StatusPill status={u.status} mustChange={u.mustChangePassword} />
                  </td>
                  <td className={ui.td}>
                    <RowActions user={u} self={u.id === actor.id} locked={u.isOwner && !actor.isOwner} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className={`${ui.td} text-neutral-600`}>
                    No users match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager total={total} page={page} pageSize={pageSize} sp={sp} />
      </section>
    </div>
  );
}

function StatusPill({ status, mustChange }: { status: string; mustChange: boolean }) {
  const [label, tone] =
    status === "inactive" ? ["Deactivated", "bg-neutral-100 text-neutral-700"] : mustChange ? ["Must set password", "bg-amber-50 text-amber-900"] : ["Active", "bg-green-50 text-green-800"];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}

/** Edit, activate or deactivate, and delete, right in the row. The server checks each again. */
function RowActions({ user, self, locked }: { user: { id: number; displayName: string; status: string }; self: boolean; locked: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-1.5">
      <Link href={`/admin/administrator/users/${user.id}`} className={ui.rowAction} aria-label={`Edit ${user.displayName}`}>
        Edit
      </Link>
      {!self && !locked && (
        <>
          {user.status === "active" ? (
            <ActionForm
              action={setUserStatusAction.bind(null, user.id, "inactive")}
              submitLabel="Deactivate"
              variant="rowAction"
              confirmText={`Deactivate ${user.displayName}? They'll be signed out at once and can't log in until you activate them again.`}
            />
          ) : (
            <ActionForm action={setUserStatusAction.bind(null, user.id, "active")} submitLabel="Activate" variant="rowAction" />
          )}
          <ActionForm
            action={deleteUserAction.bind(null, user.id, false)}
            submitLabel="Delete"
            variant="rowDanger"
            confirmText={`Delete ${user.displayName} for good? This can't be undone. Someone who has already worked in the panel can only be deactivated.`}
          />
        </>
      )}
    </div>
  );
}
