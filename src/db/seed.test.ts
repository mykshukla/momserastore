import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { businessSetting, category, priceRange, role, rolePermission } from "./schema";
import { seed } from "./seed";
import { inRollback } from "./test-utils";

describe("seed", () => {
  it("creates MOV 199 enabled as exact values, not floats", () =>
    inRollback(async (tx) => {
      await seed(tx);
      const rows = await tx.select().from(businessSetting);
      const get = (k: string) => rows.find((r) => r.key === k)?.value;
      expect(get("mov.amount")).toBe("199.00");
      expect(get("mov.enabled")).toBe(true);
    }));

  it("creates the six example categories from SRS 3.2, active and ordered", () =>
    inRollback(async (tx) => {
      await seed(tx);
      const cats = await tx.select().from(category).orderBy(category.displayOrder);
      expect(cats.map((c) => c.name)).toEqual([
        "Stationery & School Supplies",
        "Kids Products",
        "Kitchen & Home",
        "Gifts & Return Gifts",
        "Daily Use & Utility",
        "Accessories & More",
      ]);
      expect(cats.every((c) => c.status === "active" && c.parentId === null)).toBe(true);
    }));

  it("creates the SRS 3.3 example price ranges, the last without an upper limit", () =>
    inRollback(async (tx) => {
      await seed(tx);
      const ranges = await tx.select().from(priceRange).orderBy(priceRange.displayOrder);
      expect(ranges).toHaveLength(5);
      expect(ranges.at(-1)?.maxPrice).toBeNull();
    }));

  it("creates four roles; Owner is the protected system role", () =>
    inRollback(async (tx) => {
      await seed(tx);
      const roles = await tx.select().from(role);
      expect(roles.map((r) => r.name).sort()).toEqual(["Catalogue staff", "Enquiry staff", "Manager", "Owner"]);
      expect(roles.filter((r) => r.isSystem).map((r) => r.name)).toEqual(["Owner"]);
    }));

  it("gives roles only permissions that exist in code", () =>
    inRollback(async (tx) => {
      await seed(tx);
      const perms = await tx.select().from(rolePermission);
      expect(perms.length).toBeGreaterThan(0);
      for (const p of perms) expect(PERMISSIONS).toContain(p.permission);
    }));

  it("can run twice without duplicating or overwriting the owner's changes", () =>
    inRollback(async (tx) => {
      await seed(tx);
      await tx.update(businessSetting).set({ value: "250.00" }).where(eq(businessSetting.key, "mov.amount"));
      await seed(tx);
      expect(await tx.select().from(category)).toHaveLength(6);
      expect(await tx.select().from(role)).toHaveLength(4);
      const [mov] = await tx.select().from(businessSetting).where(eq(businessSetting.key, "mov.amount"));
      expect(mov.value).toBe("250.00");
    }));
});
