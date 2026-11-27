import { saveRightsAction } from "../../../actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { PERMISSION_GROUPS } from "@/modules/auth/permissions";
import { listRoles } from "@/modules/auth/roles";

export const instant = false;

/** One matrix: every permission against every role (D-003). The Owner column is fixed. */
export default async function RightsPage() {
  const actor = await requireAdmin("roles.manage");
  const roles = await listRoles(db, actor);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Rights</h1>
      <ActionForm action={saveRightsAction} submitLabel="Save rights" className={`${ui.card} space-y-4`}>
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead>
              <tr>
                <th className={ui.th} scope="col">
                  Permission
                </th>
                {roles.map((r) => (
                  <th key={r.id} className={`${ui.th} text-center`} scope="col">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_GROUPS.map((g) => [
                <tr key={g.title}>
                  <th colSpan={roles.length + 1} scope="colgroup" className="bg-brand-blush px-2 py-1.5 text-left text-sm font-medium text-brand-deep-purple">
                    {g.title}
                  </th>
                </tr>,
                ...g.items.map(([p, label]) => (
                  <tr key={p}>
                    <th scope="row" className={`${ui.td} font-normal`}>
                      {label}
                    </th>
                    {roles.map((r) => (
                      <td key={r.id} className={`${ui.td} text-center`}>
                        <input
                          type="checkbox"
                          name={r.isSystem ? undefined : `perm:${r.id}`}
                          value={p}
                          defaultChecked={r.permissions.includes(p)}
                          disabled={r.isSystem}
                          aria-label={`${r.name}: ${label}`}
                          className="h-4 w-4 accent-brand-deep-purple"
                        />
                      </td>
                    ))}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <p className={ui.hint}>The Owner role always has every permission. Changes apply on each user&apos;s next click.</p>
      </ActionForm>
    </div>
  );
}
