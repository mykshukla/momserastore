import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminUser, auditLog } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "./errors";
import { createFirstOwner, resetPasswordFromTerminal } from "./first-owner";
import { actorFor } from "./test-fixtures";
import { login } from "./login";
import { getSessionUser } from "./session";

const input = { username: "Meena", displayName: "Meena", password: "a strong owner password" };

describe("create the first Owner (no default password)", () => {
  it("creates an active Owner with the chosen password and logs it", () =>
    inRollback(async (tx) => {
      await createFirstOwner(tx, input);
      const r = await login(tx, { username: "meena", password: input.password, ip: null });
      if (!r.ok) throw new Error("expected login");
      expect(r.mustChangePassword).toBe(false);
      expect((await getSessionUser(tx, r.token))?.isOwner).toBe(true);
      const [row] = await tx.select().from(adminUser);
      expect(row.passwordHash).not.toContain(input.password);
      expect((await tx.select().from(auditLog)).map((l) => l.action)).toEqual(["user.create_first_owner"]);
    }));

  it("refuses when an active Owner already exists", () =>
    inRollback(async (tx) => {
      await createFirstOwner(tx, input);
      const err = await createFirstOwner(tx, { ...input, username: "second" }).catch((e: unknown) => e);
      expect(err instanceof AppError && err.code).toBe("conflict");
    }));

  it("refuses a short password", () =>
    inRollback(async (tx) => {
      const err = await createFirstOwner(tx, { ...input, password: "short" }).catch((e: unknown) => e);
      expect(err instanceof AppError && err.code).toBe("invalid");
    }));
});

describe("password reset from the server terminal", () => {
  it("sets a new password, ends sessions, logs it, and checks the password rules", () =>
    inRollback(async (tx) => {
      const { user, token } = await actorFor(tx, "Owner");
      expect(await resetPasswordFromTerminal(tx, { username: user.username, password: "short" }).catch((e) => e.code)).toBe("invalid");
      expect(await resetPasswordFromTerminal(tx, { username: "nobody-here", password: "a long new password" }).catch((e) => e.code)).toBe("not_found");
      await resetPasswordFromTerminal(tx, { username: user.username.toUpperCase(), password: "a long new password" });
      expect(await getSessionUser(tx, token)).toBeNull();
      expect((await login(tx, { username: user.username, password: "a long new password", ip: "10.8.8.8" })).ok).toBe(true);
      const log = await tx.select().from(auditLog).where(eq(auditLog.action, "user.reset_password_terminal"));
      expect(log.map((l) => l.entityId)).toContain(String(user.id));
    }));
});
