import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession, adminUser, loginAttempt } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { login } from "./login";

const MAX_FAILED_ATTEMPTS = 5; // the seeded Settings › Security value
import { hashPassword, verifyPassword } from "./password";
import { getSessionUser } from "./session";
import { KNOWN_PASSWORD, makeUser } from "./test-fixtures";

describe("passwords (SRS 9.3)", () => {
  it("stores an Argon2id hash, never the password", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.id, u.id));
      expect(row.passwordHash).not.toContain(KNOWN_PASSWORD);
      expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
      expect(await verifyPassword(row.passwordHash, KNOWN_PASSWORD)).toBe(true);
    }));

  it("gives two different hashes for the same password (salted)", async () => {
    expect(await hashPassword("same password 1")).not.toBe(await hashPassword("same password 1"));
  });
});

describe("login", () => {
  it("a wrong password does not log in", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      const r = await login(tx, { username: u.username, password: "wrong password", ip: "1.1.1.1" });
      expect(r).toEqual({ ok: false, reason: "invalid" });
      expect(await tx.select().from(adminSession)).toHaveLength(0);
    }));

  it("an unknown username gets the same answer as a wrong password", () =>
    inRollback(async (tx) => {
      const r = await login(tx, { username: "nobody", password: "whatever", ip: "1.1.1.1" });
      expect(r).toEqual({ ok: false, reason: "invalid" });
    }));

  it("the right password logs in; the cookie token itself is never stored", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      const r = await login(tx, { username: u.username.toUpperCase(), password: KNOWN_PASSWORD, ip: "1.1.1.1" });
      if (!r.ok) throw new Error("expected login");
      const sessions = await tx.select().from(adminSession);
      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).not.toBe(r.token);
      expect((await getSessionUser(tx, r.token))?.id).toBe(u.id);
    }));

  it("a deactivated user cannot log in", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager", { status: "inactive" });
      expect(await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "1.1.1.1" })).toEqual({
        ok: false,
        reason: "invalid",
      });
    }));

  it("tells the caller when the password must be changed", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager", { mustChangePassword: true });
      const r = await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "1.1.1.1" });
      expect(r.ok && r.mustChangePassword).toBe(true);
    }));

  it("is rate limited per username: after too many failures even the right password is refused", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
        await login(tx, { username: u.username, password: "wrong", ip: `10.0.0.${i}` });
      }
      expect(await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "9.9.9.9" })).toEqual({
        ok: false,
        reason: "rate_limited",
      });
    }));

  it("is rate limited per IP across usernames", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
        await login(tx, { username: `guess${i}`, password: "wrong", ip: "6.6.6.6" });
      }
      expect(await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "6.6.6.6" })).toEqual({
        ok: false,
        reason: "rate_limited",
      });
    }));

  it("records every attempt in the login history without the password", () =>
    inRollback(async (tx) => {
      const u = await makeUser(tx, "Manager");
      await login(tx, { username: u.username, password: "wrong", ip: "1.2.3.4" });
      await login(tx, { username: u.username, password: KNOWN_PASSWORD, ip: "1.2.3.4" });
      const rows = await tx.select().from(loginAttempt).orderBy(loginAttempt.id);
      expect(rows.map((r) => r.success)).toEqual([false, true]);
      expect(rows.every((r) => r.adminUserId === u.id && r.ip === "1.2.3.4")).toBe(true);
      expect(JSON.stringify(rows)).not.toContain(KNOWN_PASSWORD);
    }));
});
