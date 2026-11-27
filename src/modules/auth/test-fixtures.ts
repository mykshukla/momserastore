import { eq } from "drizzle-orm";
import type { Tx } from "@/db";
import { adminUser, role } from "@/db/schema";
import { seed } from "@/db/seed";
import { hashPassword } from "./password";
import { getSessionUser } from "./session";
import { createSession } from "./session";

export const KNOWN_PASSWORD = "correct horse battery";

let counter = 0;

/** Seeds roles and creates an active user with the given role and KNOWN_PASSWORD. */
export async function makeUser(tx: Tx, roleName: string, extra: Partial<typeof adminUser.$inferInsert> = {}) {
  await seed(tx);
  const [r] = await tx.select().from(role).where(eq(role.name, roleName));
  if (!r) throw new Error(`No role ${roleName}`);
  const [u] = await tx
    .insert(adminUser)
    .values({
      username: `user${++counter}_${Date.now()}`,
      displayName: `User ${counter}`,
      passwordHash: await hashPassword(KNOWN_PASSWORD),
      roleId: r.id,
      mustChangePassword: false,
      ...extra,
    })
    .returning();
  return u;
}

/** A logged-in actor as the guard sees it. */
export async function actorFor(tx: Tx, roleName: string, extra: Partial<typeof adminUser.$inferInsert> = {}) {
  const u = await makeUser(tx, roleName, extra);
  const token = await createSession(tx, u.id);
  const actor = await getSessionUser(tx, token);
  if (!actor) throw new Error("no session");
  return { user: u, token, actor };
}

export async function roleId(tx: Tx, name: string) {
  const [r] = await tx.select().from(role).where(eq(role.name, name));
  return r.id;
}
