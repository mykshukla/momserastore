"use server";

import { db } from "@/db";
import { run, text, type ActionState } from "./action-helpers";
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
import { requestPasswordReset, resetPasswordWithToken } from "@/modules/auth/password-reset";
import { changeOwnPassword, changeUserRole, createUser, deleteUser, resetUserPassword, setUserStatus, signOutEverywhere, updateUserDetails } from "@/modules/auth/users";

export type { ActionState };

// Thin layer: every action checks login here and the permission inside the module it calls.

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
  await setSessionCookie(result.token, result.sessionHours);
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

const userDetails = (fd: FormData) => ({
  displayName: text(fd, "displayName"),
  mobile: text(fd, "mobile"),
  email: text(fd, "email"),
  address: text(fd, "address"),
  city: text(fd, "city"),
  state: text(fd, "state"),
  pincode: text(fd, "pincode"),
});

export async function createUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  if (text(fd, "password") !== text(fd, "confirmPassword")) return { error: "The two passwords don't match." };
  return run(async () => {
    const { user } = await createUser(db, actor, {
      ...userDetails(fd),
      username: text(fd, "username"),
      roleId: text(fd, "roleId"),
      password: text(fd, "password"),
    });
    return { redirectTo: `/admin/administrator/users/${user.id}?added=1` };
  });
}

export async function updateUserDetailsAction(userId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateUserDetails(db, actor, userId, userDetails(fd));
    return { notice: "Details saved." };
  });
}

// ---------- Forgot password (D-021), used before login ----------

export async function forgotPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requestPasswordReset(db, text(fd, "login"));
  } catch (e) {
    console.error("Password reset email failed:", e instanceof Error ? e.message : e); // no address or token in the log
  }
  return { notice: "If that account has an email address, we've sent it a reset link. It works for 30 minutes." };
}

export async function resetPasswordByLinkAction(token: string, _: ActionState, fd: FormData): Promise<ActionState> {
  if (text(fd, "newPassword") !== text(fd, "confirmPassword")) return { error: "The two passwords don't match." };
  try {
    await resetPasswordWithToken(db, token, text(fd, "newPassword"));
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    throw e;
  }
  return { redirectTo: "/admin/login?reset=1" };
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

export async function deleteUserAction(userId: number, backToList = false): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await deleteUser(db, actor, userId);
    return backToList ? { redirectTo: "/admin/administrator/users" } : { notice: "User deleted." };
  });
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
