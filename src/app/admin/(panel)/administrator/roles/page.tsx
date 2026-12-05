import Link from "next/link";
import { createRoleAction } from "../../../actions";
import { ActionForm } from "../../../_ui/action-form";
import { AddPanel, listParams, matches, paginate, Pager, Toolbar } from "../../../_ui/data-table";
import { PermissionCheckboxes } from "../../../_ui/permission-checkboxes";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";

export const instant = false;

export default async function RolesPage({ searchParams }: PageProps<"/admin/administrator/roles">) {
  const actor = await requireAdmin("roles.manage");
  const sp = await searchParams;
  const { get, page, pageSize } = listParams(sp);
  const all = (await listRoles(db, actor)).filter((r) => matches(get("q"), r.name, r.description));
  const { rows: roles, total } = paginate(all, page, pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className={ui.h1}>Roles</h1>
        <AddPanel label="Add role">
        <ActionForm action={createRoleAction} submitLabel="Create role" className="space-y-4">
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
        </AddPanel>
      </div>

      <section className={`${ui.card} overflow-x-auto`} aria-labelledby="all-roles">
        <h2 id="all-roles" className={ui.h2}>
          All roles
        </h2>
        <div className="mt-3">
          <Toolbar label="Search roles" search={get("q")} searchLabel="Search roles" clearHref="/admin/administrator/roles" />
        </div>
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
        <Pager total={total} page={page} pageSize={pageSize} sp={sp} />
      </section>

    </div>
  );
}
