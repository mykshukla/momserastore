import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { auditLog } from "@/db/schema";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { inRollback } from "@/db/test-utils";
import { localStorage } from "@/modules/media/storage";
import { pngBytes, upload } from "@/modules/media/test-fixtures";
import { createCategory } from "./categories";
import { addProductImage, deleteProductImage, moveProductImage } from "./product-images";
import { addVariant, createProduct, getProduct, listProducts, setProductStatus, updateProduct } from "./products";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

async function setup(tx: Tx, roleName = "Catalogue staff") {
  const { actor } = await actorFor(tx, roleName);
  const owner = (await actorFor(tx, "Owner")).actor;
  const cat = await createCategory(tx, owner, { name: `Kitchen ${Math.random()}` });
  const base = { name: "Steel bottle", sellingPrice: "500", minimumQuantity: 1, categoryId: cat.id };
  return { actor, owner, cat, base };
}

describe("products (SRS 3.5, 6.2, 12)", () => {
  it("a product priced 500 and one priced above 1,000 both save exactly (SRS 12)", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      expect((await createProduct(tx, actor, base)).sellingPrice).toBe("500.00");
      expect((await createProduct(tx, actor, { ...base, name: "Mixer", sellingPrice: "1499.50" })).sellingPrice).toBe("1499.50");
    }));

  it("imposes no maximum price: any amount the database can hold saves", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      const p = await createProduct(tx, actor, { ...base, sellingPrice: "9999999999.99", mrp: "9999999999.99" });
      expect(p.sellingPrice).toBe("9999999999.99");
    }));

  it("new products start as draft and available, with a slug from the name", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      const p = await createProduct(tx, actor, base);
      expect(p.productStatus).toBe("draft");
      expect(p.availabilityStatus).toBe("available");
      expect(p.slug).toMatch(/^steel-bottle/);
      const again = await createProduct(tx, actor, base);
      expect(again.slug).not.toBe(p.slug);
    }));

  it("rejects a price below ₹1, a bad amount, an MRP below the price, MOQ below 1 and an unknown category", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      expect(await code(createProduct(tx, actor, { ...base, sellingPrice: "0.50" }))).toBe("invalid");
      expect(await code(createProduct(tx, actor, { ...base, sellingPrice: "12.345" }))).toBe("invalid");
      expect(await code(createProduct(tx, actor, { ...base, sellingPrice: "abc" }))).toBe("invalid");
      expect(await code(createProduct(tx, actor, { ...base, mrp: "499.99" }))).toBe("invalid");
      expect(await code(createProduct(tx, actor, { ...base, minimumQuantity: 0 }))).toBe("invalid");
      expect(await code(createProduct(tx, actor, { ...base, categoryId: 999999 }))).toBe("invalid");
    }));

  it("SKU is optional, but unique when given (D-007)", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      expect((await createProduct(tx, actor, { ...base, sku: "" })).sku).toBeNull();
      expect((await createProduct(tx, actor, { ...base, sku: "" })).sku).toBeNull();
      await createProduct(tx, actor, { ...base, sku: "BTL-01" });
      expect(await code(createProduct(tx, actor, { ...base, sku: "btl-01" }))).toBe("conflict");
    }));

  it("edit needs products.edit; publish and deactivate need products.publish", () =>
    inRollback(async (tx) => {
      const { actor, owner, base } = await setup(tx);
      const viewer = (await actorFor(tx, "Enquiry staff")).actor;
      expect(await code(createProduct(tx, viewer, base))).toBe("forbidden");
      const p = await createProduct(tx, actor, base);
      expect(await code(setProductStatus(tx, actor, p.id, "published"))).toBe("forbidden");
      await setProductStatus(tx, owner, p.id, "published");
      await updateProduct(tx, actor, p.id, { ...base, sellingPrice: "550", isFeatured: true });
      const saved = await getProduct(tx, actor, p.id);
      expect(saved.productStatus).toBe("published");
      expect(saved.sellingPrice).toBe("550.00");
      expect(saved.isFeatured).toBe(true);
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(p.id))).orderBy(auditLog.id);
      expect(log.map((l) => l.action)).toEqual(["product.create", "product.publish", "product.update"]);
    }));

  it("variants keep an optional extra price with no maximum", () =>
    inRollback(async (tx) => {
      const { actor, base } = await setup(tx);
      const p = await createProduct(tx, actor, base);
      await addVariant(tx, actor, p.id, { variantName: "Colour", variantValue: "Red", additionalPrice: "" });
      await addVariant(tx, actor, p.id, { variantName: "Size", variantValue: "XL", additionalPrice: "25000" });
      const saved = await getProduct(tx, actor, p.id);
      expect(saved.variants.map((v) => [v.variantValue, v.additionalPrice])).toEqual([
        ["Red", null],
        ["XL", "25000.00"],
      ]);
    }));

  it("search, filter, sort and page the list", () =>
    inRollback(async (tx) => {
      const { actor, owner, base } = await setup(tx);
      const sub = await createCategory(tx, owner, { name: `Bottles ${Math.random()}`, parentId: base.categoryId });
      await createProduct(tx, actor, { ...base, name: "Zeta cup", sellingPrice: "20", sku: "ZC-1" });
      await createProduct(tx, actor, { ...base, name: "Alpha jar", sellingPrice: "900", categoryId: sub.id, isNew: true });
      const p3 = await createProduct(tx, actor, { ...base, name: "Mid pan 100%", sellingPrice: "300" });
      await setProductStatus(tx, owner, p3.id, "published");

      const names = async (f: Parameters<typeof listProducts>[2]) => (await listProducts(tx, actor, f)).rows.map((r) => r.name);
      // a top category's filter includes its subcategories (D-007)
      expect(await names({ categoryId: base.categoryId, sort: "price_asc" })).toEqual(["Zeta cup", "Mid pan 100%", "Alpha jar"]);
      expect(await names({ categoryId: base.categoryId, sort: "price_desc" })).toEqual(["Alpha jar", "Mid pan 100%", "Zeta cup"]);
      expect(await names({ categoryId: base.categoryId, q: "zc-1" })).toEqual(["Zeta cup"]);
      expect(await names({ categoryId: base.categoryId, q: "100%" })).toEqual(["Mid pan 100%"]);
      expect(await names({ categoryId: base.categoryId, status: "published" })).toEqual(["Mid pan 100%"]);
      expect(await names({ categoryId: base.categoryId, isNew: true })).toEqual(["Alpha jar"]);
      const page = await listProducts(tx, actor, { categoryId: base.categoryId, sort: "name", page: 2, pageSize: 2 });
      expect(page.total).toBe(3);
      expect(page.rows.map((r) => r.name)).toEqual(["Zeta cup"]);
    }));
});

describe("product images (SRS 3.5, 6.2)", () => {
  it("uploads several images with alt text, reorders and deletes them", () =>
    inRollback(async (tx) => {
      const storage = localStorage(await mkdtemp(path.join(tmpdir(), "media-")));
      const { actor, base } = await setup(tx);
      const p = await createProduct(tx, actor, base);
      const png = await pngBytes(800, 600);
      const a = await addProductImage(tx, storage, actor, p.id, upload("a.png", "image/png", png), "Front view");
      const b = await addProductImage(tx, storage, actor, p.id, upload("b.png", "image/png", png), "Side view");
      expect((await getProduct(tx, actor, p.id)).images.map((i) => i.id)).toEqual([a.id, b.id]);
      expect(await storage.get(a.imagePath)).not.toBeNull();

      await moveProductImage(tx, actor, b.id, "up");
      expect((await getProduct(tx, actor, p.id)).images.map((i) => i.id)).toEqual([b.id, a.id]);

      await deleteProductImage(tx, storage, actor, a.id);
      expect((await getProduct(tx, actor, p.id)).images.map((i) => i.id)).toEqual([b.id]);
      expect(await storage.get(a.imagePath)).toBeNull();
    }));

  it("needs alt text and refuses an executable", () =>
    inRollback(async (tx) => {
      const storage = localStorage(await mkdtemp(path.join(tmpdir(), "media-")));
      const { actor, base } = await setup(tx);
      const p = await createProduct(tx, actor, base);
      const png = await pngBytes(100, 100);
      expect(await code(addProductImage(tx, storage, actor, p.id, upload("a.png", "image/png", png), "  "))).toBe("invalid");
      const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(100)]);
      expect(await code(addProductImage(tx, storage, actor, p.id, upload("run.exe", "application/octet-stream", exe), "x"))).toBe("invalid");
      expect((await getProduct(tx, actor, p.id)).images).toEqual([]);
    }));
});
