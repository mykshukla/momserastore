import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { adminUser, role } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "./access";
import { AppError } from "./errors";
import { generateTemporaryPassword, hashPassword, passwordProblem, verifyPassword } from "./password";
import { revokeAllSessions, type AdminActor } from "./session";

const newUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,50}$/, "Username: 3 to 50 letters, numbers, dots, dashes or underscores."),
  displayName: z.string().trim().min(1, "Enter a name.").max(100),
  roleId: z.coerce.number().int().positive("Choose a role."),
});

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AppError("invalid", r.error.issues[0]?.message ?? "Check the form.");
  return r.data;
}

async function loadRole(db: DbOrTx, roleId: number) {
  const [r] = await db.select().from(role).where(eq(role.id, roleId));
  if (!r) throw new AppError("invalid", "That role does not exist.");
  return r;
}

/** Loads the target user. Only an Owner may change an Owner. */
async function loadTarget(db: DbOrTx, actor: AdminActor, userId: number) {
  const [row] = await db
    .select({ user: adminUser, isOwner: role.isSystem, roleName: role.name })
    .from(adminUser)
    .innerJoin(role, eq(role.id, adminUser.roleId))
    .where(eq(adminUser.id, userId));
  if (!row) throw new AppError("not_found", "User not found.");
  if (row.isOwner && !actor.isOwner) throw new AppError("forbidden", "Only an Owner can change an Owner.");
  return row;
}

/** Blocks a change that would leave no active Owner. Locks the Owner rows so two changes can't race. */
async function ensureAnotherActiveOwner(db: DbOrTx, exceptUserId: number) {
  const others = await db
    .select({ id: adminUser.id })
    .from(adminUser)
    .innerJoin(role, eq(role.id, adminUser.roleId))
    .where(and(eq(role.isSystem, true), eq(adminUser.status, "active"), ne(adminUser.id, exceptUserId)))
    .for("update", { of: adminUser });
  if (others.length === 0) throw new AppError("conflict", "There must always be at least one active Owner.");
}

export async function listUsers(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "users.manage");
  return db
    .select({
      id: adminUser.id,
      username: adminUser.username,
      displayName: adminUser.displayName,
      roleId: adminUser.roleId,
      roleName: role.name,
      isOwner: role.isSystem,
      status: adminUser.status,
      mustChangePassword: adminUser.mustChangePassword,
      lastLoginAt: adminUser.lastLoginAt,
    })
    .from(adminUser)
    .innerJoin(role, eq(role.id, adminUser.roleId))
    .orderBy(asc(adminUser.displayName));
}

export async function createUser(db: DbOrTx, actor: AdminActor, input: { username: string; displayName: string; roleId: number | string }) {
  assertCan(actor, "users.manage");
  const data = parse(newUserSchema, input);
  const r = await loadRole(db, data.roleId);
  if (r.isSystem && !actor.isOwner) throw new AppError("forbidden", "Only an Owner can give the Owner role.");
  const [taken] = await db.select({ id: adminUser.id }).from(adminUser).where(eq(adminUser.username, data.username));
  if (taken) throw new AppError("conflict", "That username is already taken.");

  const temporaryPassword = generateTemporaryPassword();
  const [user] = await db
    .insert(adminUser)
    .values({ ...data, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true })
    .returning();
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "user.create",
    entityType: "user",
    entityId: user.id,
    after: { username: user.username, displayName: user.displayName, role: r.name },
  });
  return { user, temporaryPassword };
}

export async function changeUserRole(db: DbOrTx, actor: AdminActor, userId: number, roleId: number) {
  assertCan(actor, "users.manage");
  return db.transaction(async (tx) => {
    const target = await loadTarget(tx, actor, userId);
    const next = await loadRole(tx, roleId);
    if (next.isSystem && !actor.isOwner) throw new AppError("forbidden", "Only an Owner can give the Owner role.");
    if (target.isOwner && !next.isSystem) await ensureAnotherActiveOwner(tx, userId);
    await tx.update(adminUser).set({ roleId: next.id }).where(eq(adminUser.id, userId));
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: "user.change_role",
      entityType: "user",
      entityId: userId,
      before: { role: target.roleName },
      after: { role: next.name },
    });
  });
}

export async function setUserStatus(db: DbOrTx, actor: AdminActor, userId: number, status: "active" | "inactive") {
  assertCan(actor, "users.manage");
  return db.transaction(async (tx) => {
    const target = await loadTarget(tx, actor, userId);
    if (status === "inactive") {
      if (target.isOwner) await ensureAnotherActiveOwner(tx, userId);
      if (userId === actor.id) throw new AppError("conflict", "You can't deactivate yourself.");
    }
    await tx.update(adminUser).set({ status }).where(eq(adminUser.id, userId));
    if (status === "inactive") await revokeAllSessions(tx, userId);
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: status === "inactive" ? "user.deactivate" : "user.activate",
      entityType: "user",
      entityId: userId,
      before: { status: target.user.status },
      after: { status },
    });
  });
}

/** Sets a new one-time password, ends all the user's sessions, and returns the password to show once. */
export async function resetUserPassword(db: DbOrTx, actor: AdminActor, userId: number) {
  assertCan(actor, "users.manage");
  return db.transaction(async (tx) => {
    await loadTarget(tx, actor, userId);
    const temporaryPassword = generateTemporaryPassword();
    await tx
      .update(adminUser)
      .set({ passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true })
      .where(eq(adminUser.id, userId));
    await revokeAllSessions(tx, userId);
    await writeAudit(tx, { actorAdminId: actor.id, action: "user.reset_password", entityType: "user", entityId: userId });
    return temporaryPassword;
  });
}

export async function signOutEverywhere(db: DbOrTx, actor: AdminActor, userId: number) {
  assertCan(actor, "users.manage");
  await loadTarget(db, actor, userId);
  await revokeAllSessions(db, userId);
  await writeAudit(db, { actorAdminId: actor.id, action: "user.sign_out_everywhere", entityType: "user", entityId: userId });
}

/** Any logged-in user, including one who must change a temporary password. Keeps the current session. */
export async function changeOwnPassword(db: DbOrTx, actor: AdminActor, currentPassword: string, newPassword: string) {
  const [me] = await db.select().from(adminUser).where(eq(adminUser.id, actor.id));
  if (!me || !(await verifyPassword(me.passwordHash, currentPassword))) {
    throw new AppError("invalid", "Your current password is not right.");
  }
  const problem = passwordProblem(newPassword);
  if (problem) throw new AppError("invalid", problem);
  if (newPassword === currentPassword) throw new AppError("invalid", "Choose a password different from the current one.");
  await db
    .update(adminUser)
    .set({ passwordHash: await hashPassword(newPassword), mustChangePassword: false })
    .where(eq(adminUser.id, actor.id));
  await revokeAllSessions(db, actor.id, actor.sessionId);
  await writeAudit(db, { actorAdminId: actor.id, action: "user.change_own_password", entityType: "user", entityId: actor.id });
}
