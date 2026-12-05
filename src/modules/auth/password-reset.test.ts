import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession, passwordReset } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import type { Mail } from "@/modules/enquiries/notify";
import { AppError } from "./errors";
import { login } from "./login";
import { requestPasswordReset, resetLinkIsValid, resetPasswordWithToken } from "./password-reset";
import { actorFor, makeUser } from "./test-fixtures";

const capture = () => {
  const sent: Mail[] = [];
  return { sent, send: async (m: Mail) => void sent.push(m), token: () => /token=([\w-]+)/.exec(sent.at(-1)!.text)![1] };
};

describe("forgot password (D-021)", () => {
  it("emails a link that sets a new password once, and signs the user out everywhere", () =>
    inRollback(async (tx) => {
      const { user } = await actorFor(tx, "Manager", { email: "riya@example.com" });
      const mail = capture();
      expect(await requestPasswordReset(tx, "RIYA@example.com", mail.send)).toBe(true);
      expect(mail.sent[0].to).toBe("riya@example.com");
      const token = mail.token();
      expect(await resetLinkIsValid(tx, token)).toBe(true);
      const stored = await tx.select().from(passwordReset).where(eq(passwordReset.adminUserId, user.id));
      expect(stored[0].id).not.toBe(token); // only the hash is kept

      await resetPasswordWithToken(tx, token, "a brand new password");
      expect(await tx.select().from(adminSession).where(eq(adminSession.adminUserId, user.id))).toHaveLength(0);
      const r = await login(tx, { username: user.username, password: "a brand new password", ip: "1.1.1.1" });
      expect(r.ok && r.mustChangePassword).toBe(false);
      await expect(resetPasswordWithToken(tx, token, "another new password")).rejects.toBeInstanceOf(AppError);
    }));

  it("finds the user by username too, and says nothing for unknown, email-less or inactive users", () =>
    inRollback(async (tx) => {
      const withEmail = await makeUser(tx, "Manager", { email: "a@example.com" });
      await makeUser(tx, "Manager", { username: "noemail" });
      await makeUser(tx, "Manager", { username: "gone", email: "gone@example.com", status: "inactive" });
      const mail = capture();
      expect(await requestPasswordReset(tx, withEmail.username, mail.send)).toBe(true);
      expect(await requestPasswordReset(tx, "nobody", mail.send)).toBe(false);
      expect(await requestPasswordReset(tx, "noemail", mail.send)).toBe(false);
      expect(await requestPasswordReset(tx, "gone@example.com", mail.send)).toBe(false);
      expect(mail.sent).toHaveLength(1);
    }));

  it("sends at most 3 links an hour per user and refuses short passwords", () =>
    inRollback(async (tx) => {
      await makeUser(tx, "Manager", { email: "b@example.com" });
      const mail = capture();
      for (let i = 0; i < 4; i++) await requestPasswordReset(tx, "b@example.com", mail.send);
      expect(mail.sent).toHaveLength(3);
      await expect(resetPasswordWithToken(tx, mail.token(), "short")).rejects.toThrow(/at least 10/);
    }));

  it("refuses an expired link", () =>
    inRollback(async (tx) => {
      await makeUser(tx, "Manager", { email: "c@example.com" });
      const mail = capture();
      await requestPasswordReset(tx, "c@example.com", mail.send);
      await tx.update(passwordReset).set({ expiresAt: new Date(Date.now() - 1000) });
      expect(await resetLinkIsValid(tx, mail.token())).toBe(false);
      await expect(resetPasswordWithToken(tx, mail.token(), "a brand new password")).rejects.toThrow(/expired/);
    }));
});
