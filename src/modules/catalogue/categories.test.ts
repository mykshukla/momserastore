import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, category } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory, listCategories, moveCategory, setCategoryStatus, updateCategory } from "./categories";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("categories (SRS 3.2, D-007)", () => {
  it("creates a category and a subcategory, listed under their parent in display order", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Catalogue staff");
      const toys = await createCategory(tx, actor, { name: "Toys & Games" });
      expect(toys.slug).toBe("toys-games");
      const puzzles = await createCategory(tx, actor, { name: "Puzzles", parentId: toys.id });
      const list = await listCategories(tx, actor);
      const i = list.findIndex((c) => c.id === toys.id);
      expect(list[i + 1].id).toBe(puzzles.id);
      expect(list[i + 1].parentId).toBe(toys.id);
    }));

  it("allows only two levels (D-007)", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Catalogue staff");
      const top = await createCategory(tx, actor, { name: "Top" });
      const sub = await createCategory(tx, actor, { name: "Sub", parentId: top.id });
      expect(await code(createCategory(tx, actor, { name: "Sub sub", parentId: sub.id }))).toBe("invalid");
      // a category that has subcategories cannot itself become a subcategory
      const other = await createCategory(tx, actor, { name: "Other" });
      expect(await code(updateCategory(tx, actor, top.id, { name: "Top", parentId: other.id }))).toBe("invalid");
      expect(await code(updateCategory(tx, actor, other.id, { name: "Other", parentId: other.id }))).toBe("invalid");
    }));

  it("rejects a duplicate slug and needs categories.manage", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Catalogue staff");
      await createCategory(tx, actor, { name: "Bags" });
      expect(await code(createCategory(tx, actor, { name: "Bags!" }))).toBe("conflict");
      const staff = await actorFor(tx, "Enquiry staff");
      expect(await code(createCategory(tx, staff.actor, { name: "Shoes" }))).toBe("forbidden");
    }));

  it("reorders among siblings and switches status, with an activity log entry", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const top = await createCategory(tx, actor, { name: "Parent" });
      const a = await createCategory(tx, actor, { name: "A", parentId: top.id });
      const b = await createCategory(tx, actor, { name: "B", parentId: top.id });
      await moveCategory(tx, actor, b.id, "up");
      const kids = (await listCategories(tx, actor)).filter((c) => c.parentId === top.id).map((c) => c.id);
      expect(kids).toEqual([b.id, a.id]);

      await setCategoryStatus(tx, actor, a.id, "inactive");
      const [row] = await tx.select().from(category).where(eq(category.id, a.id));
      expect(row.status).toBe("inactive");
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(a.id)));
      expect(log.map((l) => l.action)).toContain("category.deactivate");
    }));
});
