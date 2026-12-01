import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { priceRange } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { actorFor } from "@/modules/auth/test-fixtures";
import { localStorage } from "@/modules/media/storage";
import { pngBytes, upload } from "@/modules/media/test-fixtures";
import { createCategory, setCategoryStatus } from "./categories";
import { addProductImage } from "./product-images";
import { addVariant, createProduct, setProductStatus, type ProductInput } from "./products";
import { getPublicCategory, getPublicProduct, listPublicCategories, listPublicPriceRanges, listPublicProducts } from "./public";

async function catalogue(tx: Tx) {
  const { actor } = await actorFor(tx, "Owner");
  const top = await createCategory(tx, actor, { name: `Gifts ${Math.random()}` });
  const sub = await createCategory(tx, actor, { name: `Return gifts ${Math.random()}`, parentId: top.id });
  const make = async (name: string, extra: Partial<ProductInput> = {}, status: "published" | "draft" | "inactive" = "published") => {
    const p = await createProduct(tx, actor, { name, sellingPrice: "100", minimumQuantity: 1, categoryId: top.id, ...extra });
    if (status !== "draft") await setProductStatus(tx, actor, p.id, status);
    return p;
  };
  return { actor, top, sub, make };
}

const names = (r: { rows: { name: string }[] }) => r.rows.map((p) => p.name);

describe("public catalogue shows published data only (SRS 7.2, 12)", () => {
  it("counts only shown products per category and price range, and can hide unavailable items (D-020)", () =>
    inRollback(async (tx) => {
      const { top, sub, make } = await catalogue(tx);
      await make("Count A", { sellingPrice: "40" });
      await make("Count B", { categoryId: sub.id, sellingPrice: "45", availabilityStatus: "out_of_stock" });
      await make("Count draft", { sellingPrice: "41" }, "draft");
      const tree = (await listPublicCategories(tx)).find((c) => c.id === top.id)!;
      expect(tree.productCount).toBe(2); // its own product and its subcategory's, never the draft
      expect(tree.children[0].productCount).toBe(1);
      expect(names(await listPublicProducts(tx, { categoryId: top.id, hideUnavailable: true }))).toEqual(["Count A"]);
      const [range] = await tx.insert(priceRange).values({ label: "test", tagline: "Little treats", minPrice: "40.00", maxPrice: "45.00" }).returning();
      const shown = (await listPublicPriceRanges(tx)).find((r) => r.id === range.id)!;
      expect(shown.tagline).toBe("Little treats");
      expect(shown.productCount).toBeGreaterThanOrEqual(2);
    }));

  it("a published product appears; a draft or deactivated one does not, in lists or by id", () =>
    inRollback(async (tx) => {
      const { top, make } = await catalogue(tx);
      const pub = await make("Published pen");
      const draft = await make("Draft pen", {}, "draft");
      const gone = await make("Deactivated pen", {}, "inactive");
      expect(names(await listPublicProducts(tx, { categoryId: top.id }))).toEqual(["Published pen"]);
      expect((await getPublicProduct(tx, { id: pub.id }))?.name).toBe("Published pen");
      expect(await getPublicProduct(tx, { id: draft.id })).toBeNull();
      expect(await getPublicProduct(tx, { slug: gone.slug })).toBeNull();
    }));

  it("a hidden category hides itself, its subcategories and all their products until shown again (D-007)", () =>
    inRollback(async (tx) => {
      const { actor, top, sub, make } = await catalogue(tx);
      const inTop = await make("Top item");
      const inSub = await make("Sub item", { categoryId: sub.id });
      await setCategoryStatus(tx, actor, top.id, "inactive");
      expect(names(await listPublicProducts(tx, { q: "item" }))).toEqual([]);
      expect(await getPublicProduct(tx, { id: inSub.id })).toBeNull();
      expect(await getPublicCategory(tx, sub.slug)).toBeNull();
      expect((await listPublicCategories(tx)).map((c) => c.id)).not.toContain(top.id);

      await setCategoryStatus(tx, actor, top.id, "active");
      await setCategoryStatus(tx, actor, sub.id, "inactive");
      expect(await getPublicProduct(tx, { id: inTop.id })).not.toBeNull();
      expect(await getPublicProduct(tx, { id: inSub.id })).toBeNull();
      const tree = (await listPublicCategories(tx)).find((c) => c.id === top.id);
      expect(tree?.children).toEqual([]);
    }));

  it("a top category page lists its subcategories' products too (D-007)", () =>
    inRollback(async (tx) => {
      const { top, sub, make } = await catalogue(tx);
      await make("Top item", { sellingPrice: "50" });
      await make("Sub item", { categoryId: sub.id, sellingPrice: "70" });
      expect(names(await listPublicProducts(tx, { categoryId: top.id, sort: "price_asc" }))).toEqual(["Top item", "Sub item"]);
      expect(names(await listPublicProducts(tx, { categoryId: sub.id }))).toEqual(["Sub item"]);
      const page = await getPublicCategory(tx, top.slug);
      expect(page?.children.map((c) => c.id)).toEqual([sub.id]);
      expect((await getPublicCategory(tx, sub.slug))?.parent?.id).toBe(top.id);
    }));

  it("an open-ended price range has no upper limit (SRS 2.3, 3.3)", () =>
    inRollback(async (tx) => {
      const { top, make } = await catalogue(tx);
      await make("Cheap", { sellingPrice: "40" });
      await make("Dear", { sellingPrice: "750" });
      await make("Very dear", { sellingPrice: "99999999.99" });
      const ranges = await listPublicPriceRanges(tx);
      const open = ranges.find((r) => r.maxPrice === null)!;
      const low = ranges.find((r) => r.minPrice === "10.00")!;
      expect(names(await listPublicProducts(tx, { categoryId: top.id, priceRangeId: open.id, sort: "price_asc" }))).toEqual([
        "Dear",
        "Very dear",
      ]);
      expect(names(await listPublicProducts(tx, { categoryId: top.id, priceRangeId: low.id }))).toEqual(["Cheap"]);
      // a hidden range is not offered and does not filter
      await tx.insert(priceRange).values({ label: "Hidden", minPrice: "1", maxPrice: "2", status: "inactive" });
      expect((await listPublicPriceRanges(tx)).map((r) => r.label)).not.toContain("Hidden");
    }));

  it("returns only customer-facing fields, active variants and images in order", () =>
    inRollback(async (tx) => {
      const { actor, make } = await catalogue(tx);
      const p = await make("Bottle", { sku: "BT-1", mrp: "120", minimumQuantity: 3 });
      await addVariant(tx, actor, p.id, { variantName: "Colour", variantValue: "Blue" });
      const storage = localStorage(await mkdtemp(path.join(tmpdir(), "media-")));
      await addProductImage(tx, storage, actor, p.id, upload("a.png", "image/png", await pngBytes(50, 50)), "Blue bottle");

      const detail = await getPublicProduct(tx, { id: p.id });
      expect(Object.keys(detail!).sort()).toEqual(
        [
          "availabilityStatus",
          "category",
          "description",
          "id",
          "images",
          "isFeatured",
          "isNew",
          "minimumQuantity",
          "mrp",
          "name",
          "sellingPrice",
          "sku",
          "slug",
          "specifications",
          "variants",
        ].sort(),
      );
      expect(detail!.minimumQuantity).toBe(3);
      expect(detail!.images).toEqual([{ path: expect.stringMatching(/^products\//), alt: "Blue bottle" }]);
      expect(detail!.variants).toEqual([{ id: expect.any(Number), name: "Colour", value: "Blue", additionalPrice: null }]);

      const [card] = (await listPublicProducts(tx, { q: "Bottle" })).rows;
      expect(card.image?.alt).toBe("Blue bottle");
      expect(card).not.toHaveProperty("productStatus");
    }));
});
