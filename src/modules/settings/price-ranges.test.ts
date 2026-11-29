import { describe, expect, it } from "vitest";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { listPublicPriceRanges } from "@/modules/catalogue/public";
import { createPriceRange, deletePriceRange, listPriceRanges, movePriceRange, setPriceRangeStatus, updatePriceRange } from "./price-ranges";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("Settings › Price ranges (SRS 3.3, 6.4)", () => {
  it("adds a range with no upper limit and labels it automatically", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const r = await createPriceRange(tx, actor, { minPrice: "1001", maxPrice: "" });
      expect(r).toMatchObject({ label: "₹1,001+", minPrice: "1001.00", maxPrice: null });
      const r2 = await createPriceRange(tx, actor, { label: "Under ₹20", minPrice: "1", maxPrice: "19.99" });
      expect(r2.label).toBe("Under ₹20");
      expect((await listPublicPriceRanges(tx)).map((x) => x.id)).toEqual(expect.arrayContaining([r.id, r2.id]));
    }));

  it("edits, reorders, hides and deletes ranges", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const ranges = await listPriceRanges(tx, actor);
      const [first, second] = ranges;
      await movePriceRange(tx, actor, second.id, "up");
      expect((await listPriceRanges(tx, actor)).slice(0, 2).map((r) => r.id)).toEqual([second.id, first.id]);
      await updatePriceRange(tx, actor, first.id, { label: "Small gifts", minPrice: "5", maxPrice: "60" });
      expect((await listPriceRanges(tx, actor)).find((r) => r.id === first.id)).toMatchObject({ label: "Small gifts", minPrice: "5.00", maxPrice: "60.00" });
      await setPriceRangeStatus(tx, actor, first.id, "inactive");
      expect((await listPublicPriceRanges(tx)).map((r) => r.id)).not.toContain(first.id);
      await deletePriceRange(tx, actor, first.id);
      expect((await listPriceRanges(tx, actor)).map((r) => r.id)).not.toContain(first.id);
    }));

  it("refuses a maximum below the minimum and needs settings.price_ranges", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect(await code(createPriceRange(tx, actor, { minPrice: "500", maxPrice: "100" }))).toBe("invalid");
      expect(await code(createPriceRange(tx, actor, { minPrice: "abc" }))).toBe("invalid");
      const manager = (await actorFor(tx, "Manager")).actor;
      expect(await code(createPriceRange(tx, manager, { minPrice: "1" }))).toBe("forbidden");
    }));
});
