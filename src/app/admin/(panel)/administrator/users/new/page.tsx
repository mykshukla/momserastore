import Link from "next/link";
import { createUserAction } from "../../../../actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { UserFields } from "../user-fields";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listRoles } from "@/modules/auth/roles";

export const instant = false;

export default async function NewUserPage() {
  const actor = await requireAdmin("users.manage");
  const roles = (await listRoles(db, actor)).filter((r) => !r.isSystem || actor.isOwner);
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/administrator/users" className={`${ui.link} text-sm`}>
        ← Users
      </Link>
      <h1 className={ui.h1}>Add user</h1>
      <section className={ui.card}>
        <ActionForm action={createUserAction} submitLabel="Save user" className="space-y-6">
          <UserFields roles={roles} />
        </ActionForm>
      </section>
    </div>
  );
}
