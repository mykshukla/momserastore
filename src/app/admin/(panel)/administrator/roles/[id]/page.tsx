import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRoleAction, updateRoleAction } from "../../../../actions";
import { ActionForm } from "../../../../_ui/action-form";
import { PermissionCheckboxes } from "../../../../_ui/permission-checkboxes";
import { ui } from "../../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";

export const instant = false;

export default async function RolePage({ params }: PageProps<"/admin/administrator/roles/[id]">) {
  const actor = await requireAdmin("roles.manage");
  const id = Number((await params).id);
  const r = (await listRoles(db, actor)).find((x) => x.id === id);
  if (!r || r.isSystem) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/administrator/roles" className={`${ui.link} text-sm`}>
        ← Roles
      </Link>
      <h1 className={ui.h1}>{r.name}</h1>

      <section className={ui.card} aria-label="Edit role">
        <ActionForm action={updateRoleAction.bind(null, r.id)} submitLabel="Save role" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className={ui.label}>
                Name
              </label>
              <input id="name" name="name" required maxLength={50} defaultValue={r.name} className={ui.input} />
            </div>
            <div>
              <label htmlFor="description" className={ui.label}>
                Description (optional)
              </label>
              <input id="description" name="description" maxLength={200} defaultValue={r.description ?? ""} className={ui.input} />
            </div>
          </div>
          <PermissionCheckboxes name="permissions" checked={r.permissions} />
        </ActionForm>
      </section>

      <section className={ui.card} aria-labelledby="delete">
        <h2 id="delete" className={ui.h2}>
          Delete role
        </h2>
        <p className="mt-1 text-sm text-neutral-700">
          {r.users > 0 ? `${r.users} user(s) have this role. Give them another role first.` : "No users have this role."}
        </p>
        <ActionForm
          action={deleteRoleAction.bind(null, r.id)}
          submitLabel="Delete role"
          variant="danger"
          confirmText={`Delete the role "${r.name}"?`}
          className="mt-3"
        />
      </section>
    </div>
  );
}
