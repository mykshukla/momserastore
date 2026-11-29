import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, loginAttempt } from "@/db/schema";
import { hashPassword, verifyPassword } from "./password";
import { getSecuritySettings } from "@/modules/settings/security";
import { createSession } from "./session";

export type LoginResult =
  | { ok: true; token: string; mustChangePassword: boolean; sessionHours: number }
  | { ok: false; reason: "invalid" | "rate_limited" };

// Checked against when the username is unknown, so both cases take about the same time.
let dummyHash: Promise<string> | undefined;

export async function login(db: DbOrTx, input: { username: string; password: string; ip: string | null }): Promise<LoginResult> {
  const username = input.username.trim().toLowerCase().slice(0, 100);
  const ip = input.ip?.slice(0, 100) ?? null;
  const { maxFailedAttempts, lockoutMinutes, sessionHours } = await getSecuritySettings(db); // Settings › Security

  // Recent failures, counted per username and per IP address.
  const [recent] = await db
    .select({
      byUser: sql<number>`count(*) filter (where ${loginAttempt.username} = ${username})`.mapWith(Number),
      byIp: sql<number>`count(*) filter (where ${loginAttempt.ip} = ${ip})`.mapWith(Number),
    })
    .from(loginAttempt)
    .where(sql`${loginAttempt.success} = false and ${loginAttempt.createdAt} > now() - make_interval(mins => ${lockoutMinutes})`);

  const [user] = await db.select().from(adminUser).where(eq(adminUser.username, username));
  const record = (success: boolean) =>
    db.insert(loginAttempt).values({ username, adminUserId: user?.id ?? null, success, ip });

  if (recent.byUser >= maxFailedAttempts || recent.byIp >= maxFailedAttempts) {
    await record(false);
    return { ok: false, reason: "rate_limited" };
  }

  const valid = user
    ? (await verifyPassword(user.passwordHash, input.password)) && user.status === "active"
    : await verifyPassword(await (dummyHash ??= hashPassword("not a real password")), input.password).then(() => false);

  await record(valid);
  if (!valid || !user) return { ok: false, reason: "invalid" };

  await db.update(adminUser).set({ lastLoginAt: sql`now()` }).where(eq(adminUser.id, user.id));
  return { ok: true, token: await createSession(db, user.id, sessionHours), mustChangePassword: user.mustChangePassword, sessionHours };
}
