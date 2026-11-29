import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { login } from "@/modules/auth/login";
import { actorFor, KNOWN_PASSWORD, makeUser } from "@/modules/auth/test-fixtures";
import { allowAttempt } from "@/modules/enquiries/rate-limit";
import { getSecuritySettings, updateSecuritySettings } from "./security";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

const defaults = { sessionHours: 12, maxFailedAttempts: 5, lockoutMinutes: 15, enquiryLimit: 10 };

describe("Settings › Security (D-006)", () => {
  it("starts from the seed values", () =>
    inRollback(async (tx) => {
      await actorFor(tx, "Owner");
      expect(await getSecuritySettings(tx)).toEqual(defaults);
    }));

  it("the lockout, session length and enquiry limit follow the settings at once", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      await updateSecuritySettings(tx, actor, { sessionHours: "2", maxFailedAttempts: "3", lockoutMinutes: "30", enquiryLimit: "2" });

      const u = await makeUser(tx, "Manager");
      for (let i = 0; i < 3; i++) await login(tx, { username: u.username, password: "wrong", ip: `10.5.0.${i}` });
      expect(await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "10.5.9.9" })).toEqual({ ok: false, reason: "rate_limited" });

      const other = await makeUser(tx, "Manager");
      const r = await login(tx, { username: other.username, password: KNOWN_PASSWORD, ip: "10.6.0.1" });
      if (!r.ok) throw new Error("login");
      expect(r.sessionHours).toBe(2);
      const [{ hours }] = await tx
        .select({ hours: sql<number>`round(extract(epoch from ${adminSession.expiresAt} - now()) / 3600)::int` })
        .from(adminSession)
        .where(eq(adminSession.adminUserId, other.id));
      expect(hours).toBe(2);

      expect(await allowAttempt(tx, "enquiry", "10.7.7.7")).toBe(true);
      expect(await allowAttempt(tx, "enquiry", "10.7.7.7")).toBe(true);
      expect(await allowAttempt(tx, "enquiry", "10.7.7.7")).toBe(false);
    }));

  it("keeps values in safe ranges and needs settings.security", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const ok = { sessionHours: "12", maxFailedAttempts: "5", lockoutMinutes: "15", enquiryLimit: "10" };
      expect(await code(updateSecuritySettings(tx, actor, { ...ok, sessionHours: "0" }))).toBe("invalid");
      expect(await code(updateSecuritySettings(tx, actor, { ...ok, maxFailedAttempts: "1" }))).toBe("invalid");
      expect(await code(updateSecuritySettings(tx, actor, { ...ok, enquiryLimit: "abc" }))).toBe("invalid");
      const manager = (await actorFor(tx, "Manager")).actor;
      expect(await code(updateSecuritySettings(tx, manager, ok))).toBe("forbidden");
    }));
});
