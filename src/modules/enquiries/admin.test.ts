import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Tx } from "@/db";
import { auditLog, enquiry } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory } from "@/modules/catalogue/categories";
import { createProduct, setProductStatus } from "@/modules/catalogue/products";
import { dashboardCounts, exportEnquiriesCsv, getEnquiry, listEnquiries, updateEnquiry } from "./admin";
import { submitBulkEnquiry, submitEnquiry } from "./submit";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

async function withEnquiries(tx: Tx) {
  const { actor: owner } = await actorFor(tx, "Owner");
  const cat = await createCategory(tx, owner, { name: `Shop ${Math.random()}` });
  const p = await createProduct(tx, owner, { name: "Water bottle", sellingPrice: "250", minimumQuantity: 1, categoryId: cat.id });
  await setProductStatus(tx, owner, p.id, "published");
  const send = async (name: string, mobile: string, email?: string) => {
    const r = await submitEnquiry(tx, { name, mobile, email, lines: [{ productId: p.id, quantity: 1 }] }, { ip: `10.1.${Math.random()}` });
    if (!r.ok) throw new Error(JSON.stringify(r));
    return r;
  };
  const a = await send("Asha Rao", "9876500011", "asha@example.com");
  const b = await send("Bilal Khan", "9876500022");
  const bulk = await submitBulkEnquiry(tx, { name: "Chitra", mobile: "7000000033", productOrCategory: "Pens", quantity: "50" }, { ip: "10.2.2.2" });
  if (!bulk.ok) throw new Error("bulk");
  return { owner, p, a, b, bulk };
}

describe("admin enquiry list (SRS 6.3)", () => {
  it("lists newest first and searches by enquiry number or mobile number", () =>
    inRollback(async (tx) => {
      const { owner, a, b } = await withEnquiries(tx);
      const all = await listEnquiries(tx, owner, {});
      expect(all.rows.slice(0, 3).map((r) => r.customerName)).toEqual(["Chitra", "Bilal Khan", "Asha Rao"]);
      expect((await listEnquiries(tx, owner, { q: a.enquiryNumber.toLowerCase() })).rows.map((r) => r.id)).toEqual([a.id]);
      expect((await listEnquiries(tx, owner, { q: "98765 00022" })).rows.map((r) => r.id)).toEqual([b.id]);
      expect((await listEnquiries(tx, owner, { q: "+919876500022" })).rows.map((r) => r.id)).toEqual([b.id]);
    }));

  it("filters by status and by date (India time)", () =>
    inRollback(async (tx) => {
      const { owner, a, b } = await withEnquiries(tx);
      await updateEnquiry(tx, owner, a.id, { status: "contacted" });
      expect((await listEnquiries(tx, owner, { status: "contacted" })).rows.map((r) => r.id)).toEqual([a.id]);
      // 30 Jun 2026 23:30 in India is 18:00 UTC
      await tx.update(enquiry).set({ createdAt: sql`'2026-06-30 18:00:00+00'` }).where(eq(enquiry.id, b.id));
      const day = await listEnquiries(tx, owner, { from: "2026-06-30", to: "2026-06-30" });
      expect(day.rows.map((r) => r.id)).toEqual([b.id]);
      expect((await listEnquiries(tx, owner, { from: "2026-07-01", to: "2026-07-01" })).rows).toEqual([]);
    }));

  it("needs enquiries.view, and hides full contact details without enquiries.view_contact", () =>
    inRollback(async (tx) => {
      const { a } = await withEnquiries(tx);
      const catalogue = (await actorFor(tx, "Catalogue staff")).actor;
      expect(await code(listEnquiries(tx, catalogue, {}))).toBe("forbidden");
      expect(await code(getEnquiry(tx, catalogue, a.id))).toBe("forbidden");

      const viewer = (await actorFor(tx, "Enquiry staff")).actor;
      viewer.permissions.delete("enquiries.view_contact");
      const row = (await listEnquiries(tx, viewer, { q: a.enquiryNumber })).rows[0];
      expect(row.mobile).toBe("+91 ••••••0011");
      const detail = await getEnquiry(tx, viewer, a.id);
      expect(detail.mobile).toBe("+91 ••••••0011");
      expect(detail.email).toBe("a•••@example.com");
      expect(JSON.stringify(detail)).not.toContain("9876500011");
    }));
});

describe("admin enquiry detail, status and remarks (SRS 4.6, 6.3)", () => {
  it("shows customer details and every line item with its snapshots", () =>
    inRollback(async (tx) => {
      const { owner, a, bulk } = await withEnquiries(tx);
      const d = await getEnquiry(tx, owner, a.id);
      expect(d).toMatchObject({ enquiryNumber: a.enquiryNumber, customerName: "Asha Rao", mobile: "+919876500011", email: "asha@example.com", indicativeTotal: "250.00", status: "new" });
      expect(d.items).toEqual([expect.objectContaining({ productNameSnapshot: "Water bottle", unitPriceSnapshot: "250.00", quantity: 1, lineTotal: "250.00" })]);
      expect((await getEnquiry(tx, owner, bulk.id))).toMatchObject({ type: "bulk", bulkProductOrCategory: "Pens", bulkQuantity: 50, items: [] });
    }));

  it("changes status to any of the six statuses and adds remarks with author and time, all logged", () =>
    inRollback(async (tx) => {
      const { owner, a } = await withEnquiries(tx);
      const staff = (await actorFor(tx, "Enquiry staff")).actor;
      for (const status of ["contacted", "discussion_in_progress", "converted", "not_interested", "closed", "new"] as const) {
        await updateEnquiry(tx, staff, a.id, { status });
        expect((await getEnquiry(tx, owner, a.id)).status).toBe(status);
      }
      await updateEnquiry(tx, staff, a.id, { remark: "  Called, wants delivery on Friday. " });
      const d = await getEnquiry(tx, owner, a.id);
      expect(d.remarks).toEqual([expect.objectContaining({ remark: "Called, wants delivery on Friday.", author: staff.displayName, createdAt: expect.any(Date) })]);
      const log = await tx.select().from(auditLog).where(eq(auditLog.entityId, String(a.id)));
      expect(log.filter((l) => l.action === "enquiry.status").length).toBe(6);
      expect(log.some((l) => l.action === "enquiry.remark")).toBe(true);
    }));

  it("refuses an unknown status, an empty remark and a user without enquiries.update", () =>
    inRollback(async (tx) => {
      const { owner, a } = await withEnquiries(tx);
      expect(await code(updateEnquiry(tx, owner, a.id, { status: "shipped" as never }))).toBe("invalid");
      expect(await code(updateEnquiry(tx, owner, a.id, { remark: "   " }))).toBe("invalid");
      expect(await code(updateEnquiry(tx, owner, 999999, { status: "closed" }))).toBe("not_found");
      const viewer = (await actorFor(tx, "Enquiry staff")).actor;
      viewer.permissions.delete("enquiries.update");
      expect(await code(updateEnquiry(tx, viewer, a.id, { status: "closed" }))).toBe("forbidden");
    }));
});

describe("CSV export (SRS 6.3)", () => {
  it("contains exactly the filtered enquiries", () =>
    inRollback(async (tx) => {
      const { owner, a, b, bulk } = await withEnquiries(tx);
      await updateEnquiry(tx, owner, b.id, { status: "converted" });
      const rows = (csv: string) => csv.trim().split("\r\n");
      const converted = rows(await exportEnquiriesCsv(tx, owner, { status: "converted" }));
      expect(converted[0]).toMatch(/^Enquiry number,Type,Received,Status,Name,Mobile,Email/);
      expect(converted.slice(1).map((l) => l.split(",")[0])).toEqual([b.enquiryNumber]);
      const all = rows(await exportEnquiriesCsv(tx, owner, {}));
      expect(all.slice(1).map((l) => l.split(",")[0])).toEqual(expect.arrayContaining([a.enquiryNumber, b.enquiryNumber, bulk.enquiryNumber]));
      expect(all.slice(1).length).toBe((await listEnquiries(tx, owner, { pageSize: 10000 })).total);
    }));

  it("escapes commas and quotes, defuses spreadsheet formulas, and needs enquiries.export", () =>
    inRollback(async (tx) => {
      const { owner, p } = await withEnquiries(tx);
      const r = await submitEnquiry(tx, { name: '=HYPERLINK("x"), Ltd', mobile: "9876500044", message: "a,b", lines: [{ productId: p.id, quantity: 1 }] }, { ip: "10.3.3.3" });
      if (!r.ok) throw new Error("save");
      const csv = await exportEnquiriesCsv(tx, owner, { q: r.enquiryNumber });
      expect(csv).toContain(`"'=HYPERLINK(""x""), Ltd"`);
      const staff = (await actorFor(tx, "Enquiry staff")).actor;
      expect(await code(exportEnquiriesCsv(tx, staff, {}))).toBe("forbidden");
    }));
});

describe("dashboard counts (SRS 6.1)", () => {
  it("counts products, categories and enquiries, showing only what the user may see", () =>
    inRollback(async (tx) => {
      const { owner } = await withEnquiries(tx);
      const c = await dashboardCounts(tx, owner);
      expect(c.products).toMatchObject({ total: expect.any(Number), published: expect.any(Number), draftOrInactive: expect.any(Number) });
      expect(c.products!.total).toBe(c.products!.published + c.products!.draftOrInactive);
      expect(c.categories!.top).toBeGreaterThanOrEqual(7);
      expect(c.enquiries!.new).toBeGreaterThanOrEqual(3);
      expect(c.enquiries!.recent.length).toBeGreaterThanOrEqual(3);
      const catalogue = (await actorFor(tx, "Catalogue staff")).actor;
      const limited = await dashboardCounts(tx, catalogue);
      expect(limited.enquiries).toBeNull();
      expect(limited.products).not.toBeNull();
    }));
});
