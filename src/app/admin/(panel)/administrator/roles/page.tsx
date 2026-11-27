import Link from "next/link";
import { createRoleAction } from "../../../actions";
import { ActionForm } from "../../../_ui/action-form";
import { PermissionCheckboxes } from "../../../_ui/permission-checkboxes";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";

export const instant = false;

export default async function RolesPage() {
  const actor = await requireAdmin("roles.manage");
  const roles = await listRoles(db, actor);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Roles</h1>

      <section className={`${ui.card} overflow-x-auto`} aria-labelledby="all-roles">
        <h2 id="all-roles" className={ui.h2}>
          All roles
        </h2>
        <table className={`${ui.table} mt-3`}>
          <thead>
            <tr>
              <th className={ui.th}>Role</th>
              <th className={ui.th}>Permissions</th>
              <th className={ui.th}>Users</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r.id}>
                <td className={ui.td}>
                  {r.isSystem ? (
                    <span>
                      {r.name} <span className="text-xs text-neutral-600">(fixed: always every permission)</span>
                    </span>
                  ) : (
                    <Link href={`/admin/administrator/roles/${r.id}`} className={ui.link}>
                      {r.name}
                    </Link>
                  )}
                  {r.description && <span className="block text-xs text-neutral-600">{r.description}</span>}
                </td>
                <td className={ui.td}>{r.isSystem ? "All" : r.permissions.length}</td>
                <td className={ui.td}>{r.users}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={ui.card} aria-labelledby="new-role">
        <h2 id="new-role" className={ui.h2}>
          New role
        </h2>
        <ActionForm action={createRoleAction} submitLabel="Create role" className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className={ui.label}>
                Name
              </label>
              <input id="name" name="name" required maxLength={50} className={ui.input} />
            </div>
            <div>
              <label htmlFor="description" className={ui.label}>
                Description (optional)
              </label>
              <input id="description" name="description" maxLength={200} className={ui.input} />
            </div>
          </div>
          <PermissionCheckboxes name="permissions" checked={[]} />
        </ActionForm>
      </section>
    </div>
  );
}
