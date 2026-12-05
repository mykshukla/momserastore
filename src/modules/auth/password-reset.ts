import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull, or, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { adminUser, passwordReset } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { sendWithSmtp, type SendMail } from "@/modules/enquiries/notify";
import { siteUrl } from "@/modules/seo/seo";
import { AppError } from "./errors";
import { hashPassword, passwordProblem } from "./password";
import { revokeAllSessions } from "./session";

// D-021: "Forgot password" for admin users who have an email address.
const LINK_MINUTES = 30;
const MAX_LINKS_PER_HOUR = 3;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Emails a one-time reset link. The answer is the same whether or not the account exists, so the
 * form can't be used to find usernames or emails. Returns whether a mail was sent (for tests and logs).
 */
export async function requestPasswordReset(db: DbOrTx, usernameOrEmail: string, send: SendMail = sendWithSmtp) {
  const key = usernameOrEmail.trim().toLowerCase().slice(0, 200);
  if (!key) return false;
  const [user] = await db
    .select()
    .from(adminUser)
    .where(and(or(eq(adminUser.username, key), eq(adminUser.email, key)), eq(adminUser.status, "active")));
  if (!user?.email) return false;

  const [{ recent }] = await db
    .select({ recent: count() })
    .from(passwordReset)
    .where(and(eq(passwordReset.adminUserId, user.id), gt(passwordReset.createdAt, sql`now() - interval '1 hour'`)));
  if (recent >= MAX_LINKS_PER_HOUR) return false;

  const token = randomBytes(32).toString("base64url");
  await db.insert(passwordReset).values({
    id: hashToken(token),
    adminUserId: user.id,
    expiresAt: sql`now() + make_interval(mins => ${LINK_MINUTES})`,
  });
  await send({
    to: user.email,
    subject: "Reset your Mom's Era admin password",
    text: [
      `Hello ${user.displayName},`,
      "",
      "Someone asked to reset the password for your Mom's Era admin account. To choose a new password, open this link:",
      `${siteUrl()}/admin/reset-password?token=${token}`,
      "",
      `The link works once and expires in ${LINK_MINUTES} minutes. If you didn't ask for this, ignore this email; your password stays the same.`,
    ].join("\n"),
  });
  await writeAudit(db, { actorAdminId: null, action: "user.request_password_reset", entityType: "user", entityId: user.id });
  return true;
}

/** Whether a link can still be used, for showing the form or a "link expired" message. */
export async function resetLinkIsValid(db: DbOrTx, token: string) {
  const [row] = await db
    .select({ id: passwordReset.id })
    .from(passwordReset)
    .where(and(eq(passwordReset.id, hashToken(token)), isNull(passwordReset.usedAt), gt(passwordReset.expiresAt, sql`now()`)));
  return Boolean(row);
}

/** Sets the new password, uses up the link and every other open link, and ends all sessions. */
export async function resetPasswordWithToken(db: DbOrTx, token: string, newPassword: string) {
  const problem = passwordProblem(newPassword);
  if (problem) throw new AppError("invalid", problem);
  const [row] = await db
    .update(passwordReset)
    .set({ usedAt: sql`now()` })
    .where(and(eq(passwordReset.id, hashToken(token)), isNull(passwordReset.usedAt), gt(passwordReset.expiresAt, sql`now()`)))
    .returning({ adminUserId: passwordReset.adminUserId });
  if (!row) throw new AppError("invalid", "This link has expired or was already used. Ask for a new one.");
  const [user] = await db.select().from(adminUser).where(eq(adminUser.id, row.adminUserId));
  if (!user || user.status !== "active") throw new AppError("invalid", "This account can't be used. Ask an Owner.");

  await db.update(adminUser).set({ passwordHash: await hashPassword(newPassword), mustChangePassword: false }).where(eq(adminUser.id, user.id));
  await db.update(passwordReset).set({ usedAt: sql`now()` }).where(and(eq(passwordReset.adminUserId, user.id), isNull(passwordReset.usedAt)));
  await revokeAllSessions(db, user.id);
  await writeAudit(db, { actorAdminId: null, action: "user.reset_password_by_email", entityType: "user", entityId: user.id });
}
