import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, role } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "./errors";
import { createRole, deleteRole, updateRole } from "./roles";
import { getSessionUser } from "./session";
import { actorFor, roleId } from "./test-fixtures";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("custom roles (D-001)", () => {
  it("a user without roles.manage is rejected by the server", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Manager");
      expect(await code(createRole(tx, actor, { name: "Packer", permissions: [] }))).toBe("forbidden");
    }));

  it("the owner creates a custom role with ticked permissions", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const r = await createRole(tx, actor, { name: "Packer", permissions: ["enquiries.view"] });
      expect(r.name).toBe("Packer");
    }));

  it("rejects a permission that does not exist in code", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect(await code(createRole(tx, actor, { name: "Bad", permissions: ["everything" as never] }))).toBe("invalid");
    }));

  it("the Owner role cannot be edited or deleted", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const ownerRole = await roleId(tx, "Owner");
      expect(await code(updateRole(tx, actor, ownerRole, { name: "Boss" }))).toBe("conflict");
      expect(await code(updateRole(tx, actor, ownerRole, { permissions: [] }))).toBe("conflict");
      expect(await code(deleteRole(tx, actor, ownerRole))).toBe("conflict");
    }));

  it("a role in use cannot be deleted; an unused one can", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      await actorFor(tx, "Enquiry staff");
      expect(await code(deleteRole(tx, actor, await roleId(tx, "Enquiry staff")))).toBe("conflict");
      const unused = await createRole(tx, actor, { name: "Unused", permissions: [] });
      await deleteRole(tx, actor, unused.id);
      expect(await tx.select().from(role).where(eq(role.id, unused.id))).toHaveLength(0);
    }));

  it("permission changes apply to logged-in users on their next request", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const staff = await actorFor(tx, "Catalogue staff");
      await updateRole(tx, actor, staff.user.roleId, { permissions: ["products.view"] });
      expect([...(await getSessionUser(tx, staff.token))!.permissions]).toEqual(["products.view"]);
    }));

  it("every role and permission change writes an activity log entry", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const r = await createRole(tx, actor, { name: "Packer", permissions: ["enquiries.view"] });
      await updateRole(tx, actor, r.id, { name: "Packing", permissions: ["enquiries.view", "enquiries.update"] });
      await deleteRole(tx, actor, r.id);
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(r.id))).orderBy(auditLog.id);
      expect(log.map((l) => l.action)).toEqual(["role.create", "role.update", "role.delete"]);
      expect(log[1].before).toMatchObject({ name: "Packer", permissions: ["enquiries.view"] });
      expect(log[1].after).toMatchObject({ name: "Packing", permissions: ["enquiries.update", "enquiries.view"] });
    }));
});
