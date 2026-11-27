import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { adminSession, adminUser, rolePermission } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { PERMISSIONS } from "./permissions";
import { getSessionUser, revokeSession } from "./session";
import { actorFor } from "./test-fixtures";

describe("sessions and permissions", () => {
  it("returns the user's role permissions", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Catalogue staff");
      expect(actor.isOwner).toBe(false);
      expect([...actor.permissions].sort()).toEqual(["categories.manage", "products.edit", "products.view"]);
    }));

  it("gives the Owner every permission", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect(actor.isOwner).toBe(true);
      expect([...actor.permissions].sort()).toEqual([...PERMISSIONS].sort());
    }));

  it("an unknown token, an expired session and a revoked session give no user", () =>
    inRollback(async (tx) => {
      expect(await getSessionUser(tx, "not-a-token")).toBeNull();
      const { token, user } = await actorFor(tx, "Manager");
      await tx.update(adminSession).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(adminSession.adminUserId, user.id));
      expect(await getSessionUser(tx, token)).toBeNull();

      const second = await actorFor(tx, "Manager");
      await revokeSession(tx, second.token);
      expect(await getSessionUser(tx, second.token)).toBeNull();
    }));

  it("a deactivated user's session stops working at once", () =>
    inRollback(async (tx) => {
      const { token, user } = await actorFor(tx, "Manager");
      await tx.update(adminUser).set({ status: "inactive" }).where(eq(adminUser.id, user.id));
      expect(await getSessionUser(tx, token)).toBeNull();
    }));

  it("changing a role's permissions applies on the user's next request", () =>
    inRollback(async (tx) => {
      const { token, user } = await actorFor(tx, "Catalogue staff");
      await tx.insert(rolePermission).values({ roleId: user.roleId, permission: "audit.view" });
      expect((await getSessionUser(tx, token))?.permissions.has("audit.view")).toBe(true);
    }));
});
