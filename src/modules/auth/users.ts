import { and, asc, count, eq, ilike, ne, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { adminUser, auditLog, enquiryRemark, role } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "./access";
import { AppError } from "./errors";
import { INDIAN_STATES } from "./indian-states";
import { parseIndianMobile } from "@/modules/enquiries/mobile";
import { generateTemporaryPassword, hashPassword, passwordProblem, verifyPassword } from "./password";
import { revokeAllSessions, type AdminActor } from "./session";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

/** D-021: name, contact and location. Everything except the name is optional. */
const detailsSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a name.").max(100),
  mobile: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const m = parseIndianMobile(v);
      if (!m) ctx.addIssue({ code: "custom", message: "Mobile: enter a 10-digit Indian mobile number." });
      return m;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine((v) => !v || z.email().safeParse(v).success, "Email: enter a valid email address.")
    .transform((v) => v || null),
  address: optional(300),
  city: optional(80),
  state: z
    .string()
    .trim()
    .refine((v) => !v || (INDIAN_STATES as readonly string[]).includes(v), "Choose a state from the list.")
    .transform((v) => v || null),
  pincode: z
    .string()
    .trim()
    .refine((v) => !v || /^[1-9]\d{5}$/.test(v), "Pincode: 6 digits.")
    .transform((v) => v || null),
});

const newUserSchema = detailsSchema.extend({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,50}$/, "Username: 3 to 50 letters, numbers, dots, dashes or underscores."),
  roleId: z.coerce.number().int().positive("Choose a role."),
  password: z.string(),
});

// Fields left out count as blank.
const BLANK = { mobile: "", email: "", address: "", city: "", state: "", pincode: "" };

export type UserDetailsInput = Partial<Record<keyof z.input<typeof detailsSchema>, string>> & { displayName: string };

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

const userColumns = {
  id: adminUser.id,
  username: adminUser.username,
  displayName: adminUser.displayName,
  roleId: adminUser.roleId,
  roleName: role.name,
  isOwner: role.isSystem,
  status: adminUser.status,
  mustChangePassword: adminUser.mustChangePassword,
  lastLoginAt: adminUser.lastLoginAt,
  mobile: adminUser.mobile,
  email: adminUser.email,
  address: adminUser.address,
  city: adminUser.city,
  state: adminUser.state,
  pincode: adminUser.pincode,
};

export type UserFilters = { q?: string; roleId?: number; status?: "active" | "inactive"; city?: string; page?: number; pageSize?: number };

/** The Users table: search, filters and paging, done in SQL. */
export async function listUsers(db: DbOrTx, actor: AdminActor, f: UserFilters = {}) {
  assertCan(actor, "users.manage");
  const where: SQL[] = [];
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(or(ilike(adminUser.displayName, like), ilike(adminUser.username, like), ilike(adminUser.email, like), ilike(adminUser.mobile, like), ilike(adminUser.city, like))!);
  }
  if (f.roleId) where.push(eq(adminUser.roleId, f.roleId));
  if (f.status) where.push(eq(adminUser.status, f.status));
  if (f.city) where.push(ilike(adminUser.city, f.city));
  const filter = where.length ? and(...where) : undefined;
  const pageSize = f.pageSize ?? 20;
  const page = Math.max(1, f.page ?? 1);
  const [{ total }] = await db.select({ total: count() }).from(adminUser).where(filter);
  const rows = await db
    .select(userColumns)
    .from(adminUser)
    .innerJoin(role, eq(role.id, adminUser.roleId))
    .where(filter)
    .orderBy(asc(adminUser.displayName), asc(adminUser.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { rows, total, page, pageSize };
}

/** Cities in use, for the Users filter. */
export async function listUserCities(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "users.manage");
  const rows = await db.selectDistinct({ city: adminUser.city }).from(adminUser).orderBy(asc(adminUser.city));
  return rows.map((r) => r.city).filter((c): c is string => Boolean(c));
}

export async function getUser(db: DbOrTx, actor: AdminActor, userId: number) {
  assertCan(actor, "users.manage");
  const [u] = await db.select(userColumns).from(adminUser).innerJoin(role, eq(role.id, adminUser.roleId)).where(eq(adminUser.id, userId));
  return u ?? null;
}

async function ensureEmailFree(db: DbOrTx, email: string | null, exceptUserId?: number) {
  if (!email) return;
  const [taken] = await db
    .select({ id: adminUser.id })
    .from(adminUser)
    .where(exceptUserId ? and(eq(adminUser.email, email), ne(adminUser.id, exceptUserId)) : eq(adminUser.email, email));
  if (taken) throw new AppError("conflict", "Another user already has that email.");
}

/** D-021: the admin types the first password; the user must change it at first login. */
export async function createUser(db: DbOrTx, actor: AdminActor, input: UserDetailsInput & { username: string; roleId: number | string; password: string }) {
  assertCan(actor, "users.manage");
  const { password, ...data } = parse(newUserSchema, { ...BLANK, ...input });
  const problem = passwordProblem(password);
  if (problem) throw new AppError("invalid", `Password: ${problem}`);
  const r = await loadRole(db, data.roleId);
  if (r.isSystem && !actor.isOwner) throw new AppError("forbidden", "Only an Owner can give the Owner role.");
  const [taken] = await db.select({ id: adminUser.id }).from(adminUser).where(eq(adminUser.username, data.username));
  if (taken) throw new AppError("conflict", "That username is already taken.");
  await ensureEmailFree(db, data.email);

  const [user] = await db
    .insert(adminUser)
    .values({ ...data, passwordHash: await hashPassword(password), mustChangePassword: true })
    .returning();
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "user.create",
    entityType: "user",
    entityId: user.id,
    after: { username: user.username, displayName: user.displayName, role: r.name, email: user.email, city: user.city },
  });
  return { user };
}

/** Edits name, contact and location. Username, role and password have their own actions. */
export async function updateUserDetails(db: DbOrTx, actor: AdminActor, userId: number, input: UserDetailsInput) {
  assertCan(actor, "users.manage");
  const data = parse(detailsSchema, { ...BLANK, ...input });
  return db.transaction(async (tx) => {
    const target = await loadTarget(tx, actor, userId);
    await ensureEmailFree(tx, data.email, userId);
    await tx.update(adminUser).set(data).where(eq(adminUser.id, userId));
    const before = Object.fromEntries(Object.keys(data).map((k) => [k, target.user[k as keyof typeof data]]));
    await writeAudit(tx, { actorAdminId: actor.id, action: "user.update", entityType: "user", entityId: userId, before, after: data });
  });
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

/**
 * Deletes a user added by mistake. Anyone who has already done something (activity log, enquiry
 * remarks) is kept for the record and must be deactivated instead; the log can't lose its "who".
 */
export async function deleteUser(db: DbOrTx, actor: AdminActor, userId: number) {
  assertCan(actor, "users.manage");
  return db.transaction(async (tx) => {
    if (userId === actor.id) throw new AppError("conflict", "You can't delete yourself.");
    const target = await loadTarget(tx, actor, userId);
    if (target.isOwner) await ensureAnotherActiveOwner(tx, userId);
    const [{ n: acted }] = await tx.select({ n: count() }).from(auditLog).where(eq(auditLog.actorAdminId, userId));
    const [{ n: remarks }] = await tx.select({ n: count() }).from(enquiryRemark).where(eq(enquiryRemark.adminUserId, userId));
    if (acted + remarks > 0) {
      throw new AppError("conflict", `${target.user.displayName} has already worked in the admin panel, so they're kept for the record. Deactivate them instead.`);
    }
    await tx.delete(adminUser).where(eq(adminUser.id, userId));
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: "user.delete",
      entityType: "user",
      entityId: userId,
      before: { username: target.user.username, displayName: target.user.displayName, role: target.roleName },
    });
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
