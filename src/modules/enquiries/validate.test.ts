import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { inRollback } from "@/db/test-utils";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory, setCategoryStatus } from "@/modules/catalogue/categories";
import { addVariant, createProduct, setProductStatus, setVariantStatus, type ProductInput } from "@/modules/catalogue/products";
import { updateEnquiryRules } from "@/modules/settings/enquiry-rules";
import { validateEnquiryList } from "./validate";

async function shop(tx: Tx) {
  const { actor } = await actorFor(tx, "Owner");
  const cat = await createCategory(tx, actor, { name: `Shop ${Math.random()}` });
  const make = async (extra: Partial<ProductInput> & { sellingPrice: string }, status: "published" | "draft" | "inactive" = "published") => {
    const p = await createProduct(tx, actor, { name: `Item ${Math.random()}`, minimumQuantity: 1, categoryId: cat.id, ...extra });
    if (status !== "draft") await setProductStatus(tx, actor, p.id, status);
    return p;
  };
  return { actor, cat, make };
}

const codes = (r: Awaited<ReturnType<typeof validateEnquiryList>>) => (r.ok ? [] : r.errors.map((e) => e.code));

describe("Enquiry List validation (SRS 4.2, 12)", () => {
  it("MOQ 5 with quantity 4 is blocked with a clear message; MOQ 1 with quantity 1 passes the MOQ check", () =>
    inRollback(async (tx) => {
      const { make } = await shop(tx);
      const pen = await make({ name: "Gel pen", sellingPrice: "50", minimumQuantity: 5 });
      const r = await validateEnquiryList(tx, [{ productId: pen.id, quantity: 4 }]);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.errors).toContainEqual({
          code: "below_minimum_quantity",
          productId: pen.id,
          variantId: null,
          message: "Gel pen: the minimum quantity is 5. You asked for 4.",
        });
      }
      const bottle = await make({ sellingPrice: "199", minimumQuantity: 1 });
      expect(await validateEnquiryList(tx, [{ productId: bottle.id, quantity: 1 }])).toMatchObject({ ok: true });
    }));

  it("blocks combined values of 150 and 198 when MOV is 199, and accepts exactly 199", () =>
    inRollback(async (tx) => {
      const { make } = await shop(tx);
      const a = await make({ sellingPrice: "50" });
      const b = await make({ sellingPrice: "49.50" });
      const r150 = await validateEnquiryList(tx, [{ productId: a.id, quantity: 3 }]);
      expect(codes(r150)).toEqual(["below_minimum_order_value"]);
      if (!r150.ok) expect(r150.errors[0].message).toBe("The combined indicative value is ₹150. The minimum for an enquiry is ₹199.");
      expect(codes(await validateEnquiryList(tx, [{ productId: a.id, quantity: 3 }, { productId: b.id, quantity: 1 }]))).toEqual([]); // 199.50
      const c = await make({ sellingPrice: "99" });
      expect(codes(await validateEnquiryList(tx, [{ productId: c.id, quantity: 2 }]))).toEqual(["below_minimum_order_value"]); // 198
      const r199 = await validateEnquiryList(tx, [{ productId: a.id, quantity: 2 }, { productId: c.id, quantity: 1 }]);
      expect(r199).toMatchObject({ ok: true, total: "199.00" });
    }));

  it("ignores any price, total or MOQ sent by the browser and recalculates from the database", () =>
    inRollback(async (tx) => {
      const { make } = await shop(tx);
      const p = await make({ sellingPrice: "120.25", minimumQuantity: 2 });
      const tampered = [{ productId: p.id, quantity: 2, price: "1", sellingPrice: "1", minimumQuantity: 1, lineTotal: "2" }];
      const r = await validateEnquiryList(tx, tampered);
      expect(r).toMatchObject({ ok: true, total: "240.50" });
      if (r.ok) expect(r.lines[0]).toMatchObject({ unitPrice: "120.25", quantity: 2, lineTotal: "240.50", minimumQuantity: 2 });
      expect(codes(await validateEnquiryList(tx, [{ ...tampered[0], quantity: 1 }]))).toContain("below_minimum_quantity");
    }));

  it("rejects an unknown, draft, deactivated or hidden-category product id", () =>
    inRollback(async (tx) => {
      const { actor, cat, make } = await shop(tx);
      const ok = await make({ sellingPrice: "500" });
      const draft = await make({ sellingPrice: "500" }, "draft");
      const gone = await make({ sellingPrice: "500" }, "inactive");
      for (const productId of [999999, draft.id, gone.id]) {
        const r = await validateEnquiryList(tx, [{ productId: ok.id, quantity: 1 }, { productId, quantity: 1 }]);
        expect(codes(r), String(productId)).toEqual(["product_unavailable"]);
        if (!r.ok) expect(r.errors[0].message).not.toMatch(/Item/); // never reveals an unpublished product's name
      }
      await setCategoryStatus(tx, actor, cat.id, "inactive");
      expect(codes(await validateEnquiryList(tx, [{ productId: ok.id, quantity: 1 }]))).toEqual(["product_unavailable"]);
    }));

  it("blocks Out of stock but allows Enquire for availability (D-011), following the setting", () =>
    inRollback(async (tx) => {
      const { actor, make } = await shop(tx);
      const out = await make({ name: "Lunch box", sellingPrice: "300", availabilityStatus: "out_of_stock" });
      const ask = await make({ sellingPrice: "300", availabilityStatus: "enquire" });
      expect(codes(await validateEnquiryList(tx, [{ productId: out.id, quantity: 1 }]))).toEqual(["product_out_of_stock"]);
      expect(codes(await validateEnquiryList(tx, [{ productId: ask.id, quantity: 1 }]))).toEqual([]);
      await updateEnquiryRules(tx, actor, { movAmount: "199", movEnabled: true, blockedAvailability: [] });
      expect(codes(await validateEnquiryList(tx, [{ productId: out.id, quantity: 1 }]))).toEqual([]);
    }));

  it("requires an active variant when the product has variants, and adds its extra price (D-011)", () =>
    inRollback(async (tx) => {
      const { actor, make } = await shop(tx);
      const p = await make({ name: "T-shirt", sellingPrice: "150" });
      const red = await addVariant(tx, actor, p.id, { variantName: "Colour", variantValue: "Red" });
      const xl = await addVariant(tx, actor, p.id, { variantName: "Size", variantValue: "XL", additionalPrice: "25.50" });
      expect(codes(await validateEnquiryList(tx, [{ productId: p.id, quantity: 2 }]))).toEqual(["variant_required"]);
      const r = await validateEnquiryList(tx, [{ productId: p.id, variantId: xl.id, quantity: 2 }]);
      expect(r).toMatchObject({ ok: true, total: "351.00" });
      if (r.ok) expect(r.lines[0]).toMatchObject({ variantId: xl.id, variantLabel: "Size: XL", unitPrice: "175.50" });
      expect(await validateEnquiryList(tx, [{ productId: p.id, variantId: red.id, quantity: 2 }])).toMatchObject({ total: "300.00" });

      await setVariantStatus(tx, actor, red.id, "inactive");
      expect(codes(await validateEnquiryList(tx, [{ productId: p.id, variantId: red.id, quantity: 2 }]))).toEqual(["variant_unavailable"]);
      const plain = await make({ sellingPrice: "300" });
      expect(codes(await validateEnquiryList(tx, [{ productId: plain.id, variantId: xl.id, quantity: 1 }]))).toEqual(["variant_unavailable"]);
    }));

  it("needs at least one line, whole quantities, and merges repeated lines", () =>
    inRollback(async (tx) => {
      const { make } = await shop(tx);
      const p = await make({ sellingPrice: "100", minimumQuantity: 2 });
      expect(codes(await validateEnquiryList(tx, []))).toEqual(["empty_list"]);
      expect(codes(await validateEnquiryList(tx, [{ productId: p.id, quantity: 2.5 }]))).toEqual(["invalid_input"]);
      expect(codes(await validateEnquiryList(tx, [{ productId: p.id, quantity: 0 }]))).toEqual(["invalid_input"]);
      const r = await validateEnquiryList(tx, [
        { productId: p.id, quantity: 1 },
        { productId: p.id, quantity: 1 },
      ]);
      expect(r).toMatchObject({ ok: true, total: "200.00" });
      if (r.ok) expect(r.lines).toHaveLength(1);
    }));

  it("has no maximum: a very large value is computed exactly", () =>
    inRollback(async (tx) => {
      const { make } = await shop(tx);
      const p = await make({ sellingPrice: "99999999.99" });
      expect(await validateEnquiryList(tx, [{ productId: p.id, quantity: 3 }])).toMatchObject({ ok: true, total: "299999999.97" });
    }));
});

describe("MOV setting applies at once (SRS 2.1, 12)", () => {
  it("changing or switching off MOV changes the next validation, without a deployment", () =>
    inRollback(async (tx) => {
      const { actor, make } = await shop(tx);
      const p = await make({ sellingPrice: "150" });
      const list = [{ productId: p.id, quantity: 1 }];
      expect(codes(await validateEnquiryList(tx, list))).toEqual(["below_minimum_order_value"]);
      await updateEnquiryRules(tx, actor, { movAmount: "150", movEnabled: true, blockedAvailability: ["out_of_stock"] });
      expect(codes(await validateEnquiryList(tx, list))).toEqual([]);
      await updateEnquiryRules(tx, actor, { movAmount: "1000", movEnabled: true, blockedAvailability: ["out_of_stock"] });
      expect(codes(await validateEnquiryList(tx, list))).toEqual(["below_minimum_order_value"]);
      await updateEnquiryRules(tx, actor, { movAmount: "1000", movEnabled: false, blockedAvailability: ["out_of_stock"] });
      expect(codes(await validateEnquiryList(tx, list))).toEqual([]);
    }));
});
