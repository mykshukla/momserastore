"use server";

import { refresh } from "next/cache";
import { db } from "@/db";
import { AppError } from "@/modules/auth/errors";
import { login } from "@/modules/auth/login";
import {
  clearSessionCookie,
  clientIp,
  getCurrentAdmin,
  readSessionToken,
  requireAdmin,
  setSessionCookie,
} from "@/modules/auth/next";
import { PERMISSIONS, type Permission } from "@/modules/auth/permissions";
import { createRole, deleteRole, listRoles, updateRole } from "@/modules/auth/roles";
import { revokeSession } from "@/modules/auth/session";
import { changeOwnPassword, changeUserRole, createUser, resetUserPassword, setUserStatus, signOutEverywhere } from "@/modules/auth/users";

// Thin layer: every action checks login here and the permission inside the module it calls.

/**
 * `redirectTo` makes the form do a full page load. Used whenever who is logged in changes (login,
 * logout, password change): a soft navigation could replay the browser's cached admin pages from
 * before the change (seen in e2e: /admin served the old redirect to /admin/change-password).
 */
export type ActionState = { error?: string; notice?: string; temporaryPassword?: string; forUser?: string; redirectTo?: string };

/** Runs a change, turns rule errors into a message, and refreshes the page. */
async function run(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    const result = await fn();
    refresh();
    return result ?? { notice: "Saved." };
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    throw e; // includes Next's redirect signal
  }
}

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");
const permissionsFrom = (fd: FormData, key: string) =>
  fd.getAll(key).map(String).filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));

// ---------- Login and own password ----------

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const result = await login(db, { username: text(fd, "username"), password: text(fd, "password"), ip: await clientIp() });
  if (!result.ok) {
    return {
      error: result.reason === "rate_limited" ? "Too many failed attempts. Wait 15 minutes and try again." : "Wrong username or password.",
    };
  }
  await setSessionCookie(result.token);
  return { redirectTo: result.mustChangePassword ? "/admin/change-password" : "/admin" };
}

export async function logoutAction(): Promise<ActionState> {
  const token = await readSessionToken();
  if (token) await revokeSession(db, token);
  await clearSessionCookie();
  return { redirectTo: "/admin/login" };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await getCurrentAdmin();
  if (!actor) return { redirectTo: "/admin/login" };
  if (text(fd, "newPassword") !== text(fd, "confirmPassword")) return { error: "The two new passwords don't match." };
  try {
    await changeOwnPassword(db, actor, text(fd, "currentPassword"), text(fd, "newPassword"));
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    throw e;
  }
  return { redirectTo: "/admin" };
}

// ---------- Users ----------

export async function createUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const { user, temporaryPassword } = await createUser(db, actor, {
      username: text(fd, "username"),
      displayName: text(fd, "displayName"),
      roleId: text(fd, "roleId"),
    });
    return { notice: `User ${user.username} created.`, temporaryPassword, forUser: user.username };
  });
}

export async function changeUserRoleAction(userId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => changeUserRole(db, actor, userId, Number(text(fd, "roleId"))));
}

export async function setUserStatusAction(userId: number, status: "active" | "inactive"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await setUserStatus(db, actor, userId, status);
    return { notice: status === "inactive" ? "User deactivated and signed out." : "User activated." };
  });
}

export async function resetPasswordAction(userId: number, username: string): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => ({
    notice: "Password reset. The user is signed out and must set a new password at next login.",
    temporaryPassword: await resetUserPassword(db, actor, userId),
    forUser: username,
  }));
}

export async function signOutEverywhereAction(userId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await signOutEverywhere(db, actor, userId);
    return { notice: "Signed out on every device." };
  });
}

// ---------- Roles and rights ----------

export async function createRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const r = await createRole(db, actor, {
      name: text(fd, "name"),
      description: text(fd, "description"),
      permissions: permissionsFrom(fd, "permissions"),
    });
    return { notice: `Role ${r.name} created.` };
  });
}

export async function updateRoleAction(roleId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() =>
    updateRole(db, actor, roleId, {
      name: text(fd, "name"),
      description: text(fd, "description"),
      permissions: permissionsFrom(fd, "permissions"),
    }),
  );
}

export async function deleteRoleAction(roleId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  const result = await run(() => deleteRole(db, actor, roleId));
  return result.error ? result : { redirectTo: "/admin/administrator/roles" };
}

/** Rights matrix: one form, every editable role, saved together or not at all. */
export async function saveRightsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() =>
    db.transaction(async (tx) => {
      for (const r of await listRoles(tx, actor)) {
        if (!r.isSystem) await updateRole(tx, actor, r.id, { permissions: permissionsFrom(fd, `perm:${r.id}`) });
      }
    }),
  );
}
