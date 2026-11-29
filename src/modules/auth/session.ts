import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminSession, adminUser, role, rolePermission } from "@/db/schema";
import { PERMISSIONS, type Permission } from "./permissions";

export const SESSION_COOKIE = "me_admin_session";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** The logged-in admin, as every guard sees it. Permissions are read fresh on each request. */
export type AdminActor = {
  id: number;
  username: string;
  displayName: string;
  roleId: number;
  roleName: string;
  isOwner: boolean;
  mustChangePassword: boolean;
  permissions: Set<Permission>;
  sessionId: string;
};

/** Creates a session and returns the token for the cookie. Only its SHA-256 is stored. */
/** `hours` comes from Settings › Security (login passes it); 12 is only the fallback for tests and scripts. */
export async function createSession(db: DbOrTx, adminUserId: number, hours = 12) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(adminSession).values({
    id: hashToken(token),
    adminUserId,
    expiresAt: sql`now() + make_interval(hours => ${hours})`,
  });
  return token;
}

export async function getSessionUser(db: DbOrTx, token: string): Promise<AdminActor | null> {
  const sessionId = hashToken(token);
  const [row] = await db
    .select({
      id: adminUser.id,
      username: adminUser.username,
      displayName: adminUser.displayName,
      roleId: adminUser.roleId,
      roleName: role.name,
      isOwner: role.isSystem,
      mustChangePassword: adminUser.mustChangePassword,
    })
    .from(adminSession)
    .innerJoin(adminUser, eq(adminUser.id, adminSession.adminUserId))
    .innerJoin(role, eq(role.id, adminUser.roleId))
    .where(and(eq(adminSession.id, sessionId), gt(adminSession.expiresAt, sql`now()`), eq(adminUser.status, "active")));
  if (!row) return null;

  const granted = row.isOwner
    ? PERMISSIONS
    : (await db.select({ p: rolePermission.permission }).from(rolePermission).where(eq(rolePermission.roleId, row.roleId)))
        .map((r) => r.p)
        .filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));
  return { ...row, permissions: new Set(granted), sessionId };
}

export async function revokeSession(db: DbOrTx, token: string) {
  await db.delete(adminSession).where(eq(adminSession.id, hashToken(token)));
}

export async function revokeAllSessions(db: DbOrTx, adminUserId: number, exceptSessionId?: string) {
  await db
    .delete(adminSession)
    .where(
      exceptSessionId
        ? and(eq(adminSession.adminUserId, adminUserId), ne(adminSession.id, exceptSessionId))
        : eq(adminSession.adminUserId, adminUserId),
    );
}
