import { asc, count, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, role, rolePermission } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan, can } from "./access";
import { AppError } from "./errors";
import { PERMISSIONS, type Permission } from "./permissions";
import type { AdminActor } from "./session";

function cleanName(name: string) {
  const n = name.trim();
  if (n.length < 1 || n.length > 50) throw new AppError("invalid", "Role name: 1 to 50 characters.");
  return n;
}

function cleanPermissions(permissions: readonly string[]) {
  for (const p of permissions) {
    if (!(PERMISSIONS as readonly string[]).includes(p)) throw new AppError("invalid", `Unknown permission: ${p}`);
  }
  return [...new Set(permissions)].sort() as Permission[];
}

async function loadEditableRole(db: DbOrTx, roleId: number) {
  const [r] = await db.select().from(role).where(eq(role.id, roleId));
  if (!r) throw new AppError("not_found", "Role not found.");
  if (r.isSystem) throw new AppError("conflict", "The Owner role always has every permission and can't be changed.");
  return r;
}

async function permissionsOf(db: DbOrTx, roleId: number) {
  return (await db.select({ p: rolePermission.permission }).from(rolePermission).where(eq(rolePermission.roleId, roleId)))
    .map((r) => r.p)
    .sort();
}

async function ensureNameFree(db: DbOrTx, name: string, exceptId?: number) {
  const [other] = await db.select({ id: role.id }).from(role).where(eq(role.name, name));
  if (other && other.id !== exceptId) throw new AppError("conflict", "A role with that name already exists.");
}

/** Roles with their permissions and how many users have each. Users screen needs this for its role list. */
export async function listRoles(db: DbOrTx, actor: AdminActor) {
  if (!can(actor, "roles.manage")) assertCan(actor, "users.manage");
  const roles = await db
    .select({ id: role.id, name: role.name, description: role.description, isSystem: role.isSystem, users: count(adminUser.id) })
    .from(role)
    .leftJoin(adminUser, eq(adminUser.roleId, role.id))
    .groupBy(role.id)
    .orderBy(asc(role.isSystem), asc(role.name));
  const perms = await db.select().from(rolePermission);
  return roles.map((r) => ({
    ...r,
    permissions: r.isSystem ? [...PERMISSIONS] : perms.filter((p) => p.roleId === r.id).map((p) => p.permission),
  }));
}

export async function createRole(
  db: DbOrTx,
  actor: AdminActor,
  input: { name: string; description?: string | null; permissions: readonly Permission[] },
) {
  assertCan(actor, "roles.manage");
  const name = cleanName(input.name);
  const permissions = cleanPermissions(input.permissions);
  await ensureNameFree(db, name);
  const [r] = await db.insert(role).values({ name, description: input.description?.trim() || null }).returning();
  if (permissions.length) await db.insert(rolePermission).values(permissions.map((permission) => ({ roleId: r.id, permission })));
  await writeAudit(db, { actorAdminId: actor.id, action: "role.create", entityType: "role", entityId: r.id, after: { name, permissions } });
  return r;
}

export async function updateRole(
  db: DbOrTx,
  actor: AdminActor,
  roleId: number,
  input: { name?: string; description?: string | null; permissions?: readonly Permission[] },
) {
  assertCan(actor, "roles.manage");
  return db.transaction(async (tx) => {
    const r = await loadEditableRole(tx, roleId);
    const before = { name: r.name, description: r.description, permissions: await permissionsOf(tx, roleId) };
    const name = input.name === undefined ? r.name : cleanName(input.name);
    const description = input.description === undefined ? r.description : input.description?.trim() || null;
    const permissions = input.permissions === undefined ? before.permissions : cleanPermissions(input.permissions);
    if (name !== r.name) await ensureNameFree(tx, name, roleId);

    await tx.update(role).set({ name, description }).where(eq(role.id, roleId));
    if (input.permissions !== undefined) {
      await tx.delete(rolePermission).where(eq(rolePermission.roleId, roleId));
      if (permissions.length) await tx.insert(rolePermission).values(permissions.map((permission) => ({ roleId, permission })));
    }
    const after = { name, description, permissions };
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      await writeAudit(tx, { actorAdminId: actor.id, action: "role.update", entityType: "role", entityId: roleId, before, after });
    }
  });
}

export async function deleteRole(db: DbOrTx, actor: AdminActor, roleId: number) {
  assertCan(actor, "roles.manage");
  return db.transaction(async (tx) => {
    const r = await loadEditableRole(tx, roleId);
    const [{ n }] = await tx.select({ n: count() }).from(adminUser).where(eq(adminUser.roleId, roleId));
    if (n > 0) throw new AppError("conflict", `${n} user${n === 1 ? " still has" : "s still have"} this role. Give them another role first.`);
    const before = { name: r.name, permissions: await permissionsOf(tx, roleId) };
    await tx.delete(role).where(eq(role.id, roleId));
    await writeAudit(tx, { actorAdminId: actor.id, action: "role.delete", entityType: "role", entityId: roleId, before });
  });
}
