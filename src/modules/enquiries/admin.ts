import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { adminUser, category, enquiry, enquiryItem, enquiryRemark, enquiryStatus, product } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan, can } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";

export type EnquiryStatus = (typeof enquiryStatus.enumValues)[number];

// SRS 4.6: internal tracking statuses, not order fulfilment.
export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: "New",
  contacted: "Contacted",
  discussion_in_progress: "Discussion in progress",
  converted: "Converted",
  not_interested: "Not interested",
  closed: "Closed",
};

export type EnquiryFilters = { q?: string; status?: EnquiryStatus; from?: string; to?: string; page?: number; pageSize?: number };

const isDate = (v: string | null | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function enquiryFiltersFrom(get: (key: string) => string | null | undefined): EnquiryFilters {
  const status = get("status");
  return {
    q: get("q")?.trim().slice(0, 50) || undefined,
    status: enquiryStatus.enumValues.includes(status as EnquiryStatus) ? (status as EnquiryStatus) : undefined,
    from: isDate(get("from")) ? get("from")! : undefined,
    to: isDate(get("to")) ? get("to")! : undefined,
    page: Math.max(1, Math.floor(Number(get("page")) || 1)),
  };
}

// Without enquiries.view_contact staff see only enough to tell customers apart.
const maskMobile = (m: string) => `+91 ••••••${m.slice(-4)}`;
const maskEmail = (e: string | null) => (e ? `${e[0]}•••${e.slice(e.indexOf("@"))}` : null);
const contact = (actor: AdminActor) => {
  const full = can(actor, "enquiries.view_contact");
  return { mobile: (m: string) => (full ? m : maskMobile(m)), email: (e: string | null) => (full ? e : maskEmail(e)) };
};

/** India-time day boundaries, so "30 June" means 30 June in the shop. */
const dayStart = (d: string) => sql`(${d}::date::timestamp at time zone 'Asia/Kolkata')`;

function where(f: EnquiryFilters) {
  const parts: (SQL | undefined)[] = [];
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, "\\$&")}%`;
    const digits = f.q.replace(/\D/g, "");
    parts.push(or(ilike(enquiry.enquiryNumber, like), digits.length >= 4 ? ilike(enquiry.mobileE164, `%${digits}%`) : undefined));
  }
  if (f.status) parts.push(eq(enquiry.status, f.status));
  if (f.from) parts.push(gte(enquiry.createdAt, dayStart(f.from)));
  if (f.to) parts.push(lt(enquiry.createdAt, sql`${dayStart(f.to)} + interval '1 day'`));
  return and(...parts);
}

const itemCount = sql<number>`(select count(*)::int from ${enquiryItem} where ${enquiryItem.enquiryId} = ${enquiry.id})`;

export async function listEnquiries(db: DbOrTx, actor: AdminActor, f: EnquiryFilters) {
  assertCan(actor, "enquiries.view");
  const pageSize = f.pageSize ?? 25;
  const page = Math.max(1, f.page ?? 1);
  const filter = where(f);
  const [{ total }] = await db.select({ total: count() }).from(enquiry).where(filter);
  const rows = await db
    .select({
      id: enquiry.id,
      enquiryNumber: enquiry.enquiryNumber,
      type: enquiry.type,
      createdAt: enquiry.createdAt,
      customerName: enquiry.customerName,
      mobile: enquiry.mobileE164,
      status: enquiry.status,
      indicativeTotal: enquiry.indicativeTotal,
      items: itemCount,
      notificationStatus: enquiry.notificationStatus,
    })
    .from(enquiry)
    .where(filter)
    .orderBy(desc(enquiry.createdAt), desc(enquiry.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const c = contact(actor);
  return { rows: rows.map((r) => ({ ...r, mobile: c.mobile(r.mobile) })), total, page, pageSize };
}

export async function getEnquiry(db: DbOrTx, actor: AdminActor, id: number) {
  assertCan(actor, "enquiries.view");
  const [e] = await db.select().from(enquiry).where(eq(enquiry.id, id));
  if (!e) throw new AppError("not_found", "Enquiry not found.");
  const [items, remarks] = await Promise.all([
    db.select().from(enquiryItem).where(eq(enquiryItem.enquiryId, id)).orderBy(asc(enquiryItem.id)),
    db
      .select({ id: enquiryRemark.id, remark: enquiryRemark.remark, createdAt: enquiryRemark.createdAt, author: adminUser.displayName })
      .from(enquiryRemark)
      .innerJoin(adminUser, eq(adminUser.id, enquiryRemark.adminUserId))
      .where(eq(enquiryRemark.enquiryId, id))
      .orderBy(asc(enquiryRemark.createdAt), asc(enquiryRemark.id)),
  ]);
  const { mobileE164, email, ...rest } = e;
  const c = contact(actor);
  return { ...rest, mobile: c.mobile(mobileE164), email: c.email(email), items, remarks };
}

const updateSchema = z.object({
  status: z.enum(enquiryStatus.enumValues, { error: "Unknown status." }).optional(),
  remark: z
    .string()
    .trim()
    .min(1, "Write a remark first.")
    .max(2000, "Remark: up to 2000 characters.")
    .optional(),
});

/** Status change and/or an internal remark (SRS 6.3). Both are written to the activity log. */
export async function updateEnquiry(db: DbOrTx, actor: AdminActor, id: number, input: z.input<typeof updateSchema>) {
  assertCan(actor, "enquiries.update");
  const data = parse(updateSchema, input);
  return db.transaction(async (tx) => {
    const [e] = await tx.select({ status: enquiry.status }).from(enquiry).where(eq(enquiry.id, id)).for("update");
    if (!e) throw new AppError("not_found", "Enquiry not found.");
    if (data.status && data.status !== e.status) {
      await tx.update(enquiry).set({ status: data.status }).where(eq(enquiry.id, id));
      await writeAudit(tx, { actorAdminId: actor.id, action: "enquiry.status", entityType: "enquiry", entityId: id, before: { status: e.status }, after: { status: data.status } });
    }
    if (data.remark) {
      await tx.insert(enquiryRemark).values({ enquiryId: id, adminUserId: actor.id, remark: data.remark });
      await writeAudit(tx, { actorAdminId: actor.id, action: "enquiry.remark", entityType: "enquiry", entityId: id });
    }
  });
}

// ---------- CSV export ----------

/** One CSV cell. Values a spreadsheet would run as a formula get a leading apostrophe. */
function cell(value: unknown) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const exportDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" });

/** Exactly the enquiries matching the filters (all pages), one row each, with items in one column. */
export async function exportEnquiriesCsv(db: DbOrTx, actor: AdminActor, f: EnquiryFilters) {
  assertCan(actor, "enquiries.export");
  const c = contact(actor);
  const rows = await db.select().from(enquiry).where(where(f)).orderBy(desc(enquiry.createdAt), desc(enquiry.id));
  const items = rows.length
    ? await db
        .select()
        .from(enquiryItem)
        .where(inArray(enquiryItem.enquiryId, rows.map((e) => e.id)))
        .orderBy(asc(enquiryItem.id))
    : [];
  const header = [
    "Enquiry number", "Type", "Received", "Status", "Name", "Mobile", "Email", "City", "Items", "Indicative value",
    "Occasion", "Products / category", "Quantity", "Event date", "Budget per gift", "Message", "Wants WhatsApp offers",
  ];
  const lines = rows.map((e) =>
    [
      e.enquiryNumber,
      e.type === "bulk" ? "Bulk / return gift" : "Enquiry List",
      exportDate.format(e.createdAt),
      ENQUIRY_STATUS_LABEL[e.status],
      e.customerName,
      c.mobile(e.mobileE164),
      c.email(e.email),
      e.city,
      items
        .filter((i) => i.enquiryId === e.id)
        .map((i) => `${i.productNameSnapshot}${i.variantLabelSnapshot ? ` (${i.variantLabelSnapshot})` : ""} x ${i.quantity} @ ${i.unitPriceSnapshot}`)
        .join("; "),
      e.indicativeTotal,
      e.occasion,
      e.bulkProductOrCategory,
      e.bulkQuantity,
      e.eventDate,
      e.budgetPerGift,
      e.message,
      e.marketingConsent ? "Yes" : "No",
    ]
      .map(cell)
      .join(","),
  );
  return [header.map(cell).join(","), ...lines].join("\r\n") + "\r\n";
}

// ---------- Dashboard (SRS 6.1) ----------

/** Each block is null when the user may not see it. */
export async function dashboardCounts(db: DbOrTx, actor: AdminActor) {
  const products = can(actor, "products.view")
    ? await db
        .select({
          total: count(),
          published: sql<number>`count(*) filter (where ${product.productStatus} = 'published')::int`,
        })
        .from(product)
        .then(([r]) => ({ total: r.total, published: r.published, draftOrInactive: r.total - r.published }))
    : null;
  const categories = can(actor, "products.view")
    ? await db
        .select({ top: count(sql`case when ${isNull(category.parentId)} then 1 end`), sub: count(sql`case when ${isNotNull(category.parentId)} then 1 end`) })
        .from(category)
        .then(([r]) => r)
    : null;
  const enquiries = can(actor, "enquiries.view")
    ? {
        ...(await db
          .select({
            new: sql<number>`count(*) filter (where ${enquiry.status} = 'new')::int`,
            pending: sql<number>`count(*) filter (where ${enquiry.status} in ('contacted', 'discussion_in_progress'))::int`,
          })
          .from(enquiry)
          .then(([r]) => r)),
        recent: (await listEnquiries(db, actor, { pageSize: 5 })).rows,
      }
    : null;
  return { products, categories, enquiries };
}
