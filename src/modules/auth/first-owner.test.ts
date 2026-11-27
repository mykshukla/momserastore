import { describe, expect, it } from "vitest";
import { adminUser, auditLog } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "./errors";
import { createFirstOwner } from "./first-owner";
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
