import Link from "next/link";
import { createUserAction } from "../../../actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";
import { listUsers } from "@/modules/auth/users";

export const instant = false;

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function UsersPage() {
  const actor = await requireAdmin("users.manage");
  const [users, roles] = await Promise.all([listUsers(db, actor), listRoles(db, actor)]);
  const assignable = roles.filter((r) => !r.isSystem || actor.isOwner);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Users</h1>

      <section className={ui.card} aria-labelledby="add-user">
        <h2 id="add-user" className={ui.h2}>
          Add user
        </h2>
        <ActionForm action={createUserAction} submitLabel="Add user" className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
          <div>
            <label htmlFor="displayName" className={ui.label}>
              Name
            </label>
            <input id="displayName" name="displayName" required maxLength={100} className={ui.input} />
          </div>
          <div>
            <label htmlFor="username" className={ui.label}>
              Username
            </label>
            <input id="username" name="username" required pattern="[A-Za-z0-9._\-]{3,50}" autoComplete="off" className={ui.input} />
          </div>
          <div>
            <label htmlFor="roleId" className={ui.label}>
              Role
            </label>
            <select id="roleId" name="roleId" required className={ui.input} defaultValue="">
              <option value="" disabled>
                Choose a role
              </option>
              {assignable.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </ActionForm>
      </section>

      <section className={`${ui.card} overflow-x-auto`} aria-labelledby="all-users">
        <h2 id="all-users" className={ui.h2}>
          All users
        </h2>
        <table className={`${ui.table} mt-3`}>
          <thead>
            <tr>
              <th className={ui.th}>User</th>
              <th className={ui.th}>Role</th>
              <th className={ui.th}>Last login</th>
              <th className={ui.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className={ui.td}>
                  <Link href={`/admin/administrator/users/${u.id}`} className={ui.link}>
                    {u.displayName}
                  </Link>
                  <span className="block text-xs text-neutral-600">{u.username}</span>
                </td>
                <td className={ui.td}>{u.roleName}</td>
                <td className={ui.td}>{u.lastLoginAt ? dateTime.format(u.lastLoginAt) : "Never"}</td>
                <td className={ui.td}>
                  {u.status === "inactive" ? "Deactivated" : u.mustChangePassword ? "Must set password" : "Active"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
