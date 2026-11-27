import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, auditLog, loginAttempt } from "@/db/schema";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";

export const PAGE_SIZE = 50;

/** Append one activity log entry. Never pass passwords, hashes or tokens in before/after. */
export async function writeAudit(
  db: DbOrTx,
  entry: { actorAdminId: number | null; action: string; entityType: string; entityId?: string | number | null; before?: unknown; after?: unknown },
) {
  await db.insert(auditLog).values({
    actorAdminId: entry.actorAdminId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId == null ? null : String(entry.entityId),
    before: entry.before ?? null,
    after: entry.after ?? null,
  });
}

export type AuditFilters = { userId?: number; area?: string; from?: string; to?: string; page?: number };

/** Activity log, newest first. `from`/`to` are YYYY-MM-DD dates (to is inclusive). */
export async function listAudit(db: DbOrTx, actor: AdminActor, f: AuditFilters) {
  assertCan(actor, "audit.view");
  const page = Math.max(1, f.page ?? 1);
  const where = and(
    f.userId ? eq(auditLog.actorAdminId, f.userId) : undefined,
    f.area ? eq(auditLog.entityType, f.area) : undefined,
    f.from ? gte(auditLog.createdAt, sql`${f.from}::date`) : undefined,
    f.to ? lt(auditLog.createdAt, sql`${f.to}::date + 1`) : undefined,
  );
  const rows = await db
    .select({
      id: auditLog.id,
      createdAt: auditLog.createdAt,
      actor: adminUser.displayName,
      action: auditLog.action,
      entityType: auditLog.entityType,
      entityId: auditLog.entityId,
      before: auditLog.before,
      after: auditLog.after,
    })
    .from(auditLog)
    .leftJoin(adminUser, eq(adminUser.id, auditLog.actorAdminId))
    .where(where)
    .orderBy(desc(auditLog.id))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);
  return { rows: rows.slice(0, PAGE_SIZE), page, hasMore: rows.length > PAGE_SIZE };
}

export async function listAuditAreas(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "audit.view");
  return (await db.selectDistinct({ area: auditLog.entityType }).from(auditLog).orderBy(auditLog.entityType)).map((r) => r.area);
}

/** Users who appear in the log, for the "who" filter (no users.manage needed). */
export async function listAuditActors(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "audit.view");
  return db
    .selectDistinct({ id: adminUser.id, name: adminUser.displayName })
    .from(auditLog)
    .innerJoin(adminUser, eq(adminUser.id, auditLog.actorAdminId))
    .orderBy(adminUser.displayName);
}

export async function listLoginAttempts(db: DbOrTx, actor: AdminActor, page = 1) {
  assertCan(actor, "audit.view");
  page = Math.max(1, page);
  const rows = await db
    .select()
    .from(loginAttempt)
    .orderBy(desc(loginAttempt.id))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);
  return { rows: rows.slice(0, PAGE_SIZE), page, hasMore: rows.length > PAGE_SIZE };
}
