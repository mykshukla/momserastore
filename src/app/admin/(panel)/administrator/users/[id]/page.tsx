import Link from "next/link";
import { notFound } from "next/navigation";
import {
  changeUserRoleAction,
  resetPasswordAction,
  setUserStatusAction,
  signOutEverywhereAction,
} from "../../../../actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";
import { listUsers } from "@/modules/auth/users";

export const instant = false;

export default async function UserPage({ params }: PageProps<"/admin/administrator/users/[id]">) {
  const actor = await requireAdmin("users.manage");
  const id = Number((await params).id);
  const [users, roles] = await Promise.all([listUsers(db, actor), listRoles(db, actor)]);
  const user = users.find((u) => u.id === id);
  if (!user) notFound();
  const locked = user.isOwner && !actor.isOwner; // only an Owner changes an Owner
  const assignable = roles.filter((r) => !r.isSystem || actor.isOwner);

  return (
    <div className="space-y-6">
      <Link href="/admin/administrator/users" className={`${ui.link} text-sm`}>
        ← Users
      </Link>
      <h1 className={ui.h1}>
        {user.displayName} <span className="text-base font-normal text-neutral-600">({user.username})</span>
      </h1>
      <p className="text-sm text-neutral-700">
        {user.roleName} · {user.status === "inactive" ? "Deactivated" : "Active"}
      </p>

      {locked ? (
        <p className={ui.card}>Only an Owner can change an Owner.</p>
      ) : (
        <>
          <section className={ui.card} aria-labelledby="role">
            <h2 id="role" className={ui.h2}>
              Role
            </h2>
            <ActionForm action={changeUserRoleAction.bind(null, user.id)} submitLabel="Change role" className="mt-3 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="roleId" className={ui.label}>
                  Role
                </label>
                <select id="roleId" name="roleId" defaultValue={user.roleId} className={ui.input}>
                  {assignable.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </ActionForm>
          </section>

          <section className={`${ui.card} space-y-4`} aria-labelledby="access">
            <h2 id="access" className={ui.h2}>
              Access
            </h2>
            <ActionForm
              action={resetPasswordAction.bind(null, user.id, user.username)}
              submitLabel="Reset password"
              variant="secondary"
              confirmText={`Reset ${user.displayName}'s password? They will be signed out everywhere.`}
            />
            <ActionForm action={signOutEverywhereAction.bind(null, user.id)} submitLabel="Sign out everywhere" variant="secondary" />
            {user.status === "active" ? (
              <ActionForm
                action={setUserStatusAction.bind(null, user.id, "inactive")}
                submitLabel="Deactivate user"
                variant="danger"
                confirmText={`Deactivate ${user.displayName}? They will be signed out at once and can't log in.`}
              />
            ) : (
              <ActionForm action={setUserStatusAction.bind(null, user.id, "active")} submitLabel="Activate user" />
            )}
          </section>
        </>
      )}
    </div>
  );
}
