import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession, adminUser, auditLog } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "./errors";
import { login } from "./login";
import { getSessionUser } from "./session";
import { actorFor, KNOWN_PASSWORD, roleId } from "./test-fixtures";
import { changeOwnPassword, changeUserRole, createUser, resetUserPassword, setUserStatus, signOutEverywhere } from "./users";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("users", () => {
  it("a user without users.manage is rejected by the server", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Manager");
      const rid = await roleId(tx, "Enquiry staff");
      expect(await code(createUser(tx, actor, { username: "amit", displayName: "Amit", roleId: rid }))).toBe("forbidden");
    }));

  it("creates a user with a one-time temporary password that must be changed", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const { user, temporaryPassword } = await createUser(tx, actor, {
        username: "Amit",
        displayName: "Amit",
        roleId: await roleId(tx, "Enquiry staff"),
      });
      expect(user.username).toBe("amit");
      expect(user.mustChangePassword).toBe(true);
      expect(user.passwordHash).not.toContain(temporaryPassword);
      const r = await login(tx, { username: "amit", password: temporaryPassword, ip: "1.1.1.1" });
      expect(r.ok && r.mustChangePassword).toBe(true);
    }));

  it("rejects a duplicate username", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const rid = await roleId(tx, "Enquiry staff");
      await createUser(tx, actor, { username: "amit", displayName: "Amit", roleId: rid });
      expect(await code(createUser(tx, actor, { username: "AMIT", displayName: "Amit 2", roleId: rid }))).toBe("conflict");
    }));

  it("only an Owner can give the Owner role (no self-promotion through users.manage)", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Manager");
      actor.permissions.add("users.manage"); // a custom role with users.manage
      const ownerRole = await roleId(tx, "Owner");
      expect(await code(createUser(tx, actor, { username: "xavier", displayName: "X", roleId: ownerRole }))).toBe("forbidden");
      expect(await code(changeUserRole(tx, actor, actor.id, ownerRole))).toBe("forbidden");
    }));

  it("the last active Owner cannot be demoted or deactivated", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect(await code(changeUserRole(tx, actor, actor.id, await roleId(tx, "Manager")))).toBe("conflict");
      expect(await code(setUserStatus(tx, actor, actor.id, "inactive"))).toBe("conflict");
    }));

  it("an Owner can be demoted when another active Owner exists", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const second = await actorFor(tx, "Owner");
      await changeUserRole(tx, actor, second.user.id, await roleId(tx, "Manager"));
      expect((await getSessionUser(tx, second.token))?.isOwner).toBe(false);
    }));

  it("deactivating a user ends their sessions at once", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const staff = await actorFor(tx, "Enquiry staff");
      await setUserStatus(tx, actor, staff.user.id, "inactive");
      expect(await getSessionUser(tx, staff.token)).toBeNull();
      expect(await tx.select().from(adminSession).where(eq(adminSession.adminUserId, staff.user.id))).toHaveLength(0);
    }));

  it("sign out everywhere and password reset end the user's sessions", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const staff = await actorFor(tx, "Enquiry staff");
      await signOutEverywhere(tx, actor, staff.user.id);
      expect(await getSessionUser(tx, staff.token)).toBeNull();

      const again = await actorFor(tx, "Enquiry staff");
      const temp = await resetUserPassword(tx, actor, again.user.id);
      expect(await getSessionUser(tx, again.token)).toBeNull();
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.id, again.user.id));
      expect(row.mustChangePassword).toBe(true);
      expect((await login(tx, { username: row.username, password: temp, ip: "1.1.1.1" })).ok).toBe(true);
    }));

  it("changing your own password needs the current one and clears the must-change flag", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Enquiry staff", { mustChangePassword: true });
      expect(await code(changeOwnPassword(tx, actor, "wrong", "a new long password"))).toBe("invalid");
      expect(await code(changeOwnPassword(tx, actor, KNOWN_PASSWORD, "short"))).toBe("invalid");
      await changeOwnPassword(tx, actor, KNOWN_PASSWORD, "a new long password");
      const [row] = await tx.select().from(adminUser).where(eq(adminUser.id, actor.id));
      expect(row.mustChangePassword).toBe(false);
    }));

  it("every user change writes an activity log entry, without any password", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const { user, temporaryPassword } = await createUser(tx, actor, {
        username: "amit",
        displayName: "Amit",
        roleId: await roleId(tx, "Enquiry staff"),
      });
      await changeUserRole(tx, actor, user.id, await roleId(tx, "Catalogue staff"));
      await resetUserPassword(tx, actor, user.id);
      await signOutEverywhere(tx, actor, user.id);
      await setUserStatus(tx, actor, user.id, "inactive");
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(user.id))).orderBy(auditLog.id);
      expect(log.map((l) => l.action)).toEqual([
        "user.create",
        "user.change_role",
        "user.reset_password",
        "user.sign_out_everywhere",
        "user.deactivate",
      ]);
      expect(log.every((l) => l.actorAdminId === actor.id)).toBe(true);
      expect(JSON.stringify(log)).not.toContain(temporaryPassword);
      expect(JSON.stringify(log)).not.toContain("argon2");
    }));
});
