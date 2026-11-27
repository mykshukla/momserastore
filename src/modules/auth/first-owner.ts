import { and, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, role } from "@/db/schema";
import { seed } from "@/db/seed";
import { writeAudit } from "@/modules/audit/audit";
import { AppError } from "./errors";
import { hashPassword, passwordProblem } from "./password";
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
