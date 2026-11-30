import { and, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, role } from "@/db/schema";
import { seed } from "@/db/seed";
import { writeAudit } from "@/modules/audit/audit";
import { AppError } from "./errors";
import { hashPassword, passwordProblem } from "./password";
import { revokeAllSessions } from "./session";
import { OWNER_ROLE_NAME } from "./permissions";

/** Used once, from the command line, so the site never ships with a default password. */
export async function createFirstOwner(db: DbOrTx, input: { username: string; displayName: string; password: string }) {
  await seed(db); // makes sure the Owner role exists
  const [ownerRole] = await db.select().from(role).where(eq(role.name, OWNER_ROLE_NAME));
  const [existing] = await db
    .select({ id: adminUser.id })
    .from(adminUser)
    .where(and(eq(adminUser.roleId, ownerRole.id), eq(adminUser.status, "active")));
  if (existing) throw new AppError("conflict", "An Owner already exists. Add more users from Administrator › Users.");

  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,50}$/.test(username)) {
    throw new AppError("invalid", "Username: 3 to 50 letters, numbers, dots, dashes or underscores.");
  }
  const displayName = input.displayName.trim();
  if (!displayName) throw new AppError("invalid", "Enter a name.");
  const problem = passwordProblem(input.password);
  if (problem) throw new AppError("invalid", problem);

  const [taken] = await db.select({ id: adminUser.id }).from(adminUser).where(eq(adminUser.username, username));
  if (taken) throw new AppError("conflict", "That username is already taken.");

  const [user] = await db
    .insert(adminUser)
    .values({ username, displayName, passwordHash: await hashPassword(input.password), roleId: ownerRole.id, mustChangePassword: false })
    .returning();
  await writeAudit(db, {
    actorAdminId: null,
    action: "user.create_first_owner",
    entityType: "user",
    entityId: user.id,
    after: { username, displayName, role: OWNER_ROLE_NAME },
  });
  return user;
}

/**
 * Last-resort password reset from the server terminal (`pnpm admin:reset-password`), for when the
 * only Owner is locked out. Not reachable from the website: running it needs access to the server.
 */
export async function resetPasswordFromTerminal(db: DbOrTx, input: { username: string; password: string }) {
  const problem = passwordProblem(input.password);
  if (problem) throw new AppError("invalid", problem);
  const [user] = await db.select().from(adminUser).where(eq(adminUser.username, input.username.trim().toLowerCase()));
  if (!user) throw new AppError("not_found", "No user with that username.");
  await db.update(adminUser).set({ passwordHash: await hashPassword(input.password), mustChangePassword: false }).where(eq(adminUser.id, user.id));
  await revokeAllSessions(db, user.id);
  await writeAudit(db, { actorAdminId: null, action: "user.reset_password_terminal", entityType: "user", entityId: user.id });
  return user;
}
