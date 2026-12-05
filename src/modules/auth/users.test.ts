import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession, adminUser, auditLog } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "./errors";
import { login } from "./login";
import { getSessionUser } from "./session";
import { actorFor, KNOWN_PASSWORD, roleId } from "./test-fixtures";
import { changeOwnPassword, changeUserRole, createUser, deleteUser, getUser, listUsers, resetUserPassword, setUserStatus, signOutEverywhere, updateUserDetails } from "./users";

const PW = "first password 1";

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
      expect(await code(createUser(tx, actor, { username: "amit", displayName: "Amit", roleId: rid, password: PW }))).toBe("forbidden");
    }));

  it("creates a user with the admin's password and details; the password must be changed at first login", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const { user } = await createUser(tx, actor, {
        username: "Amit",
        displayName: "Amit",
        roleId: await roleId(tx, "Enquiry staff"),
        password: PW,
        mobile: "98765 43210",
        email: "Amit@Example.com",
        address: "12 MG Road",
        city: "Pune",
        state: "Maharashtra",
        pincode: "411001",
      });
      expect(user).toMatchObject({ username: "amit", mustChangePassword: true, mobile: "+919876543210", email: "amit@example.com", city: "Pune", pincode: "411001" });
      expect(user.passwordHash).not.toContain(PW);
      const r = await login(tx, { username: "amit", password: PW, ip: "1.1.1.1" });
      expect(r.ok && r.mustChangePassword).toBe(true);
    }));

  it("checks the password, mobile, email, state and pincode, and keeps emails unique", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const base = { displayName: "Neha", roleId: await roleId(tx, "Enquiry staff"), password: PW };
      expect(await code(createUser(tx, actor, { ...base, username: "neha", password: "short" }))).toBe("invalid");
      expect(await code(createUser(tx, actor, { ...base, username: "neha", mobile: "12345" }))).toBe("invalid");
      expect(await code(createUser(tx, actor, { ...base, username: "neha", email: "not-an-email" }))).toBe("invalid");
      expect(await code(createUser(tx, actor, { ...base, username: "neha", state: "Atlantis" }))).toBe("invalid");
      expect(await code(createUser(tx, actor, { ...base, username: "neha", pincode: "0123" }))).toBe("invalid");
      await createUser(tx, actor, { ...base, username: "neha", email: "neha@example.com" });
      expect(await code(createUser(tx, actor, { ...base, username: "neha2", email: "NEHA@example.com" }))).toBe("conflict");
    }));

  it("edits a user's details and lists users with search, filters and paging", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const rid = await roleId(tx, "Enquiry staff");
      const { user } = await createUser(tx, actor, { username: "zara", displayName: "Zara", roleId: rid, password: PW });
      await updateUserDetails(tx, actor, user.id, { displayName: "Zara Khan", city: "Nagpur", email: "zara@example.com" });
      expect(await getUser(tx, actor, user.id)).toMatchObject({ displayName: "Zara Khan", city: "Nagpur", email: "zara@example.com" });
      for (const n of ["bulk1", "bulk2", "bulk3"]) await createUser(tx, actor, { username: n, displayName: `Bulk ${n}`, roleId: rid, password: PW, city: "Pune" });

      expect((await listUsers(tx, actor, { q: "khan" })).rows.map((u) => u.username)).toEqual(["zara"]);
      expect((await listUsers(tx, actor, { city: "nagpur" })).total).toBe(1);
      const paged = await listUsers(tx, actor, { city: "Pune", pageSize: 2, page: 2 });
      expect([paged.total, paged.rows.length]).toEqual([3, 1]);
      expect((await listUsers(tx, actor, { q: "100%" })).total).toBe(0); // % is matched literally
    }));

  it("rejects a duplicate username", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const rid = await roleId(tx, "Enquiry staff");
      await createUser(tx, actor, { username: "amit", displayName: "Amit", roleId: rid, password: PW });
      expect(await code(createUser(tx, actor, { username: "AMIT", displayName: "Amit 2", roleId: rid, password: PW }))).toBe("conflict");
    }));

  it("only an Owner can give the Owner role (no self-promotion through users.manage)", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Manager");
      actor.permissions.add("users.manage"); // a custom role with users.manage
      const ownerRole = await roleId(tx, "Owner");
      expect(await code(createUser(tx, actor, { username: "xavier", displayName: "X", roleId: ownerRole, password: PW }))).toBe("forbidden");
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
      const { user } = await createUser(tx, actor, {
        username: "amit",
        displayName: "Amit",
        roleId: await roleId(tx, "Enquiry staff"),
        password: PW,
      });
      await updateUserDetails(tx, actor, user.id, { displayName: "Amit S", city: "Pune" });
      await changeUserRole(tx, actor, user.id, await roleId(tx, "Catalogue staff"));
      await resetUserPassword(tx, actor, user.id);
      await signOutEverywhere(tx, actor, user.id);
      await setUserStatus(tx, actor, user.id, "inactive");
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(user.id))).orderBy(auditLog.id);
      expect(log.map((l) => l.action)).toEqual([
        "user.create",
        "user.update",
        "user.change_role",
        "user.reset_password",
        "user.sign_out_everywhere",
        "user.deactivate",
      ]);
      expect(log.every((l) => l.actorAdminId === actor.id)).toBe(true);
      expect(JSON.stringify(log)).not.toContain(PW);
      expect(JSON.stringify(log)).not.toContain("argon2");
    }));

  it("deletes a user who has done nothing yet; anyone with history is deactivated instead", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const rid = await roleId(tx, "Enquiry staff");
      const { user: mistake } = await createUser(tx, actor, { username: "typo-user", displayName: "Typo", roleId: rid, password: PW });
      await deleteUser(tx, actor, mistake.id);
      expect(await getUser(tx, actor, mistake.id)).toBeNull();
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(mistake.id)));
      expect(log.map((l) => l.action)).toContain("user.delete");

      const { user: worked } = await createUser(tx, actor, { username: "worker", displayName: "Worker", roleId: rid, password: PW });
      const workerActor = { ...actor, id: worked.id, isOwner: false };
      await changeOwnPassword(tx, workerActor, PW, "worker own password");
      expect(await code(deleteUser(tx, actor, worked.id))).toBe("conflict");
      expect(await code(deleteUser(tx, actor, actor.id))).toBe("conflict"); // not yourself
    }));
});
