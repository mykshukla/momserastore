import { count, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { enquiry, enquiryItem } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory } from "@/modules/catalogue/categories";
import { addVariant, createProduct, setProductStatus, updateProduct } from "@/modules/catalogue/products";
import { submitBulkEnquiry, submitEnquiry } from "./submit";

async function shop(tx: Tx) {
  const { actor } = await actorFor(tx, "Owner");
  const cat = await createCategory(tx, actor, { name: `Shop ${Math.random()}` });
  const p = await createProduct(tx, actor, { name: "Steel bottle", sellingPrice: "120.50", minimumQuantity: 2, categoryId: cat.id });
  await setProductStatus(tx, actor, p.id, "published");
  return { actor, cat, p };
}

const customer = { name: "  Priya Sharma ", mobile: "98765 43210", city: " Pune ", email: "priya@example.com", message: "Need by Friday" };
const ip = () => `10.0.0.${Math.floor(Math.random() * 250)}`;
const enquiries = async (tx: Tx) => (await tx.select({ n: count() }).from(enquiry))[0].n;

describe("submitting an enquiry (SRS 4.3, 7.3, 12)", () => {
  it("saves the enquiry and its items with name and price snapshots and a unique number", () =>
    inRollback(async (tx) => {
      const { actor, p } = await shop(tx);
      const r = await submitEnquiry(tx, { ...customer, lines: [{ productId: p.id, quantity: 2, price: "1" }] }, { ip: ip() });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.enquiryNumber).toMatch(/^ME-\d{4}-\d{5}$/);
      const [e] = await tx.select().from(enquiry).where(eq(enquiry.id, r.id));
      expect(e).toMatchObject({
        type: "list",
        customerName: "Priya Sharma",
        mobileE164: "+919876543210",
        email: "priya@example.com",
        city: "Pune",
        indicativeTotal: "241.00",
        status: "new",
        marketingConsent: false,
        notificationStatus: "pending",
      });
      // a later price change does not change the saved enquiry
      await updateProduct(tx, actor, p.id, { name: "Renamed", sellingPrice: "999", minimumQuantity: 2, categoryId: p.categoryId });
      const items = await tx.select().from(enquiryItem).where(eq(enquiryItem.enquiryId, r.id));
      expect(items).toEqual([
        expect.objectContaining({ productNameSnapshot: "Steel bottle", unitPriceSnapshot: "120.50", quantity: 2, lineTotal: "241.00", variantLabelSnapshot: null }),
      ]);
    }));

  it("numbers enquiries one after another within the year", () =>
    inRollback(async (tx) => {
      const { p } = await shop(tx);
      const body = { ...customer, lines: [{ productId: p.id, quantity: 2 }] };
      const a = await submitEnquiry(tx, body, { ip: ip() });
      const b = await submitEnquiry(tx, body, { ip: ip() });
      if (!a.ok || !b.ok) throw new Error("expected both to save");
      const n = (s: string) => Number(s.split("-")[2]);
      expect(n(b.enquiryNumber)).toBe(n(a.enquiryNumber) + 1);
      expect(a.enquiryNumber.slice(0, 8)).toBe(b.enquiryNumber.slice(0, 8));
    }));

  it("stores the chosen option and its price (D-011), and the offers tick only when ticked", () =>
    inRollback(async (tx) => {
      const { actor, p } = await shop(tx);
      const xl = await addVariant(tx, actor, p.id, { variantName: "Size", variantValue: "XL", additionalPrice: "9.50" });
      const r = await submitEnquiry(tx, { ...customer, marketingConsent: true, lines: [{ productId: p.id, variantId: xl.id, quantity: 2 }] }, { ip: ip() });
      if (!r.ok) throw new Error(JSON.stringify(r));
      const [item] = await tx.select().from(enquiryItem).where(eq(enquiryItem.enquiryId, r.id));
      expect(item).toMatchObject({ variantId: xl.id, variantLabelSnapshot: "Size: XL", unitPriceSnapshot: "130.00", lineTotal: "260.00" });
      expect((await tx.select().from(enquiry).where(eq(enquiry.id, r.id)))[0].marketingConsent).toBe(true);
    }));

  it("rejects bad contact details and a list that fails the rules, saving nothing", () =>
    inRollback(async (tx) => {
      const { p } = await shop(tx);
      const before = await enquiries(tx);
      const lines = [{ productId: p.id, quantity: 2 }];
      expect(await submitEnquiry(tx, { ...customer, name: " ", lines }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitEnquiry(tx, { ...customer, mobile: "12345", lines }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitEnquiry(tx, { ...customer, email: "not-an-email", lines }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitEnquiry(tx, { ...customer, message: "x".repeat(1001), lines }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      const r = await submitEnquiry(tx, { ...customer, lines: [{ productId: p.id, quantity: 1 }] }, { ip: ip() });
      expect(r).toMatchObject({ ok: false, code: "rules" });
      if (!r.ok) expect(r.errors?.map((e) => e.code)).toEqual(["below_minimum_quantity"]);
      expect(await enquiries(tx)).toBe(before);
    }));

  it("a failure while saving the items leaves no half-saved enquiry (SRS 7.3)", () =>
    inRollback(async (tx) => {
      const { p } = await shop(tx);
      const before = await enquiries(tx);
      await tx.execute(sql`create function fail_item() returns trigger as $$ begin raise exception 'disk full'; end; $$ language plpgsql`);
      await tx.execute(sql`create trigger fail_item before insert on enquiry_item for each row execute function fail_item()`);
      await expect(submitEnquiry(tx, { ...customer, lines: [{ productId: p.id, quantity: 2 }] }, { ip: ip() })).rejects.toThrow();
      expect(await enquiries(tx)).toBe(before);
    }));

  it("refuses a filled honeypot and too many enquiries from one address", () =>
    inRollback(async (tx) => {
      const { p } = await shop(tx);
      const body = { ...customer, lines: [{ productId: p.id, quantity: 2 }] };
      expect(await submitEnquiry(tx, { ...body, website: "http://spam" }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      const same = ip();
      for (let i = 0; i < 10; i++) expect((await submitEnquiry(tx, body, { ip: same })).ok).toBe(true);
      expect(await submitEnquiry(tx, body, { ip: same })).toMatchObject({ ok: false, code: "rate_limited" });
      expect((await submitEnquiry(tx, body, { ip: ip() })).ok).toBe(true);
    }));
});

describe("bulk and return-gift enquiry (SRS 4.5)", () => {
  it("saves a bulk enquiry without a product list or MOV check", () =>
    inRollback(async (tx) => {
      await shop(tx);
      const r = await submitBulkEnquiry(
        tx,
        { name: "Ravi", mobile: "+91 7012345678", occasion: "Birthday", productOrCategory: "Return gifts for 40 kids", quantity: "40", eventDate: "2026-12-20", budgetPerGift: "75", message: "" },
        { ip: ip() },
      );
      if (!r.ok) throw new Error(JSON.stringify(r));
      const [e] = await tx.select().from(enquiry).where(eq(enquiry.id, r.id));
      expect(e).toMatchObject({
        type: "bulk",
        mobileE164: "+917012345678",
        occasion: "Birthday",
        bulkProductOrCategory: "Return gifts for 40 kids",
        bulkQuantity: 40,
        eventDate: "2026-12-20",
        budgetPerGift: "75.00",
        indicativeTotal: null,
        message: null,
      });
      expect(r.enquiryNumber).toMatch(/^ME-\d{4}-\d{5}$/);
    }));

  it("needs what to supply, a whole quantity and a real date", () =>
    inRollback(async (tx) => {
      const ok = { name: "Ravi", mobile: "7012345678", productOrCategory: "Pens", quantity: "100" };
      expect(await submitBulkEnquiry(tx, { ...ok, productOrCategory: "" }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitBulkEnquiry(tx, { ...ok, quantity: "2.5" }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitBulkEnquiry(tx, { ...ok, eventDate: "2026-02-31" }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" });
      expect(await submitBulkEnquiry(tx, { ...ok, occasion: "Wedding" }, { ip: ip() })).toMatchObject({ ok: false, code: "invalid" }); // only the listed occasions
      expect((await submitBulkEnquiry(tx, ok, { ip: ip() })).ok).toBe(true);
    }));
});
