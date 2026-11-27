import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, category, enquiry, enquiryItem, priceRange, product } from "./schema";
import { inRollback } from "./test-utils";
import type { Tx } from "./index";

/** Drizzle wraps the database error; check the real PostgreSQL message underneath. */
async function expectDbError(run: Promise<unknown>, message: RegExp) {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err, "expected the database to reject this").not.toBeNull();
  const cause = (err as { cause?: { message?: string } }).cause;
  expect(cause?.message ?? String(err)).toMatch(message);
}

async function aCategory(tx: Tx, parentId: number | null = null) {
  const [row] = await tx
    .insert(category)
    .values({ name: `Cat ${Math.random()}`, slug: `cat-${Math.random()}`, parentId })
    .returning();
  return row;
}

async function aProduct(tx: Tx, sellingPrice: string, extra: Partial<typeof product.$inferInsert> = {}) {
  const cat = await aCategory(tx);
  const [row] = await tx
    .insert(product)
    .values({ name: "Pen", slug: `pen-${Math.random()}`, sellingPrice, categoryId: cat.id, ...extra })
    .returning();
  return row;
}

describe("product prices (SRS 2.3, 12)", () => {
  it("saves 500 and above 1,000 exactly", () =>
    inRollback(async (tx) => {
      expect((await aProduct(tx, "500")).sellingPrice).toBe("500.00");
      expect((await aProduct(tx, "1250.50")).sellingPrice).toBe("1250.50");
    }));

  it("has no business maximum: a very large price saves", () =>
    inRollback(async (tx) => {
      expect((await aProduct(tx, "9999999999.99")).sellingPrice).toBe("9999999999.99");
    }));

  it("keeps money exact (no float drift)", () =>
    inRollback(async (tx) => {
      await aProduct(tx, "1.10");
      const [{ total }] = await tx.execute<{ total: string }>(
        sql`select (sum(${product.sellingPrice}) * 3)::text as total from ${product}`,
      );
      expect(total).toBe("3.30");
    }));

  it("rejects a price below ₹1 and an MRP below the selling price (D-007)", async () => {
    await expectDbError(inRollback((tx) => aProduct(tx, "0.99").then(() => {})), /product_selling_price_min_one/);
    await expectDbError(inRollback((tx) => aProduct(tx, "-1").then(() => {})), /product_selling_price_min_one/);
    await expectDbError(inRollback((tx) => aProduct(tx, "10", { mrp: "9.99" }).then(() => {})), /product_mrp_not_below_price/);
  });

  it("accepts ₹1 exactly and an MRP equal to the price", () =>
    inRollback(async (tx) => {
      expect((await aProduct(tx, "1")).sellingPrice).toBe("1.00");
      expect((await aProduct(tx, "10", { mrp: "10" })).mrp).toBe("10.00");
    }));
});

describe("product defaults and MOQ (SRS 2.2, 3.5)", () => {
  it("starts as draft, available, MOQ 1, not featured or new", () =>
    inRollback(async (tx) => {
      const p = await aProduct(tx, "10");
      expect(p.productStatus).toBe("draft");
      expect(p.minimumQuantity).toBe(1);
      expect(p.isFeatured).toBe(false);
      expect(p.isNew).toBe(false);
    }));

  it("rejects a minimum quantity below 1", async () => {
    await expectDbError(
      inRollback((tx) => aProduct(tx, "10", { minimumQuantity: 0 }).then(() => {})),
      /product_minimum_quantity_positive/,
    );
  });
});

describe("categories (SRS 3.2)", () => {
  it("supports a subcategory under a parent", () =>
    inRollback(async (tx) => {
      const parent = await aCategory(tx);
      const child = await aCategory(tx, parent.id);
      expect(child.parentId).toBe(parent.id);
      expect(child.status).toBe("active");
    }));

  it("rejects a duplicate slug", async () => {
    await expectDbError(
      inRollback(async (tx) => {
        await tx.insert(category).values({ name: "A", slug: "same" });
        await tx.insert(category).values({ name: "B", slug: "same" });
      }),
      /category_slug_unique/,
    );
  });
});

describe("price ranges (SRS 3.3)", () => {
  it("allows a last range with no upper limit", () =>
    inRollback(async (tx) => {
      const [r] = await tx.insert(priceRange).values({ label: "₹501+", minPrice: "501" }).returning();
      expect(r.maxPrice).toBeNull();
    }));

  it("rejects a range whose max is below its min", async () => {
    await expectDbError(
      inRollback(async (tx) => {
        await tx.insert(priceRange).values({ label: "bad", minPrice: "100", maxPrice: "50" });
      }),
      /price_range_max_not_below_min/,
    );
  });
});

describe("enquiries (SRS 4.6, 8)", () => {
  it("saves an enquiry with item snapshots and status New", () =>
    inRollback(async (tx) => {
      const p = await aProduct(tx, "10");
      const [e] = await tx
        .insert(enquiry)
        .values({ enquiryNumber: "T-1", type: "list", customerName: "Asha", mobileE164: "+919876543210", indicativeTotal: "50" })
        .returning();
      expect(e.status).toBe("new");
      expect(e.marketingConsent).toBe(false);
      await tx.insert(enquiryItem).values({
        enquiryId: e.id,
        productId: p.id,
        productNameSnapshot: "Pen",
        unitPriceSnapshot: "10",
        quantity: 5,
        lineTotal: "50",
      });
      const items = await tx.select().from(enquiryItem).where(eq(enquiryItem.enquiryId, e.id));
      expect(items[0].unitPriceSnapshot).toBe("10.00");
    }));
});

describe("activity log (D-001)", () => {
  it("is append-only: rows cannot be updated or deleted", async () => {
    await expectDbError(
      inRollback(async (tx) => {
        const [row] = await tx.insert(auditLog).values({ action: "test", entityType: "x" }).returning();
        await tx.update(auditLog).set({ action: "changed" }).where(eq(auditLog.id, row.id));
      }),
      /append-only/,
    );
    await expectDbError(
      inRollback(async (tx) => {
        const [row] = await tx.insert(auditLog).values({ action: "test", entityType: "x" }).returning();
        await tx.delete(auditLog).where(eq(auditLog.id, row.id));
      }),
      /append-only/,
    );
  });
});
