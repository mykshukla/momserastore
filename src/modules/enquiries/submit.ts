import { sql } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { enquiry, enquiryCounter, enquiryItem } from "@/db/schema";
import { flag, optionalMoney } from "@/modules/catalogue/input";
import { parseIndianMobile } from "./mobile";
import { OCCASIONS } from "./occasions";
import { allowAttempt } from "./rate-limit";
import { validateEnquiryList, type EnquiryError } from "./validate";

export type SubmitResult =
  | { ok: true; id: number; enquiryNumber: string }
  | { ok: false; code: "invalid" | "rules" | "rate_limited"; message: string; errors?: EnquiryError[] };

// Free text is shown as text (React escapes it); only control characters are removed.
const plain = (max: number, label: string) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim())
    .refine((s) => s.length <= max, `${label}: up to ${max} characters.`);

const contact = {
  name: plain(100, "Name").refine((s) => s.length >= 2, "Enter your name."),
  mobile: z
    .string()
    .transform(parseIndianMobile)
    .refine((m) => m !== null, "Enter a 10-digit Indian mobile number.")
    .transform((m) => m!),
  message: plain(1000, "Message")
    .nullish()
    .transform((s) => s || null),
  marketingConsent: flag, // "send me offers on WhatsApp": never pre-ticked, stored as given
  website: z.string().max(0, "Please try again.").nullish(), // honeypot: people never see or fill it
};

const enquirySchema = z.object({
  ...contact,
  // Asked on the website form; optional here so older API clients keep working (D-020).
  city: plain(80, "City")
    .nullish()
    .transform((s) => s || null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => s === "" || z.email().safeParse(s).success, "Enter a valid email address, or leave it blank.")
    .nullish()
    .transform((s) => s || null),
  lines: z.unknown(),
});

const bulkSchema = z.object({
  ...contact,
  occasion: z
    .enum(OCCASIONS, { error: "Choose an occasion from the list." })
    .nullish()
    .transform((s) => s ?? null),
  productOrCategory: plain(200, "Products or category").refine((s) => s.length >= 1, "Tell us which products or category you need."),
  quantity: z.coerce.number({ error: "Enter the quantity you need." }).int("Enter a whole number.").min(1, "Enter the quantity you need.").max(2_147_483_647),
  eventDate: z
    .string()
    .nullish()
    .refine((d) => !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d)), "Enter a real date.")
    .transform((d) => d || null),
  budgetPerGift: optionalMoney("Budget per gift"),
});

function parse<T>(schema: z.ZodType<T>, input: unknown): { ok: true; data: T } | { ok: false; code: "invalid"; message: string } {
  const r = schema.safeParse(input);
  return r.success ? { ok: true, data: r.data } : { ok: false, code: "invalid", message: r.error.issues[0]?.message ?? "Check the form." };
}

/** ME-2026-00001: one counter per year (India time), incremented atomically (D-013). */
async function nextEnquiryNumber(db: DbOrTx) {
  const year = sql`extract(year from now() at time zone 'Asia/Kolkata')::int`;
  const [{ y, n }] = await db
    .insert(enquiryCounter)
    .values({ year: year as unknown as number, lastNumber: 1 })
    .onConflictDoUpdate({ target: enquiryCounter.year, set: { lastNumber: sql`${enquiryCounter.lastNumber} + 1` } })
    .returning({ y: enquiryCounter.year, n: enquiryCounter.lastNumber });
  return `ME-${y}-${String(n).padStart(5, "0")}`;
}

/** SRS 4.3 and 7.3: validate the list again on the server, then save the enquiry and items together. */
export async function submitEnquiry(db: DbOrTx, input: unknown, ctx: { ip: string | null }): Promise<SubmitResult> {
  if (!(await allowAttempt(db, "enquiry", ctx.ip))) {
    return { ok: false, code: "rate_limited", message: "Too many enquiries from your connection. Please wait a few minutes and try again." };
  }
  const form = parse(enquirySchema, input);
  if (!form.ok) return form;
  const check = await validateEnquiryList(db, form.data.lines);
  if (!check.ok) return { ok: false, code: "rules", message: check.errors[0].message, errors: check.errors };

  const { name, mobile, email, city, message, marketingConsent } = form.data;
  return db.transaction(async (tx) => {
    const enquiryNumber = await nextEnquiryNumber(tx);
    const [row] = await tx
      .insert(enquiry)
      .values({ enquiryNumber, type: "list", customerName: name, mobileE164: mobile, email, city, message, marketingConsent, indicativeTotal: check.total })
      .returning({ id: enquiry.id });
    await tx.insert(enquiryItem).values(
      check.lines.map((l) => ({
        enquiryId: row.id,
        productId: l.productId,
        productNameSnapshot: l.name,
        variantId: l.variantId,
        variantLabelSnapshot: l.variantLabel,
        unitPriceSnapshot: l.unitPrice,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
      })),
    );
    return { ok: true as const, id: row.id, enquiryNumber };
  });
}

/** SRS 4.5: bulk and return-gift enquiries. MOV is checked by the team, not here. */
export async function submitBulkEnquiry(db: DbOrTx, input: unknown, ctx: { ip: string | null }): Promise<SubmitResult> {
  if (!(await allowAttempt(db, "bulk_enquiry", ctx.ip))) {
    return { ok: false, code: "rate_limited", message: "Too many enquiries from your connection. Please wait a few minutes and try again." };
  }
  const form = parse(bulkSchema, input);
  if (!form.ok) return form;
  const { name, mobile, message, marketingConsent, occasion, productOrCategory, quantity, eventDate, budgetPerGift } = form.data;
  return db.transaction(async (tx) => {
    const enquiryNumber = await nextEnquiryNumber(tx);
    const [row] = await tx
      .insert(enquiry)
      .values({
        enquiryNumber,
        type: "bulk",
        customerName: name,
        mobileE164: mobile,
        message,
        marketingConsent,
        occasion,
        bulkProductOrCategory: productOrCategory,
        bulkQuantity: quantity,
        eventDate,
        budgetPerGift,
      })
      .returning({ id: enquiry.id });
    return { ok: true as const, id: row.id, enquiryNumber };
  });
}
