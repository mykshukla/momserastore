import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { priceRange } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { rupees } from "@/modules/catalogue/format";
import { money, moved, optionalMoney, optionalText, parse, toPaise } from "@/modules/catalogue/input";

// SRS 3.3: Shop by Price ranges are owner-managed. A blank maximum means "and above": no upper limit.
const rangeSchema = z
  .object({
    label: optionalText(40),
    tagline: optionalText(40),
    minPrice: money("From"),
    maxPrice: optionalMoney("To"),
  })
  .refine((r) => r.maxPrice === null || toPaise(r.maxPrice) >= toPaise(r.minPrice), { message: "“To” can't be lower than “From”.", path: ["maxPrice"] });

const labelFor = (r: { label: string | null; minPrice: string; maxPrice: string | null }) =>
  r.label ?? (r.maxPrice === null ? `${rupees(r.minPrice)}+` : `${rupees(r.minPrice)}–${rupees(r.maxPrice)}`);

async function load(db: DbOrTx, id: number) {
  const [r] = await db.select().from(priceRange).where(eq(priceRange.id, id));
  if (!r) throw new AppError("not_found", "Price range not found.");
  return r;
}

export async function listPriceRanges(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "settings.price_ranges");
  return db.select().from(priceRange).orderBy(asc(priceRange.displayOrder), asc(priceRange.id));
}

export async function createPriceRange(db: DbOrTx, actor: AdminActor, input: z.input<typeof rangeSchema>) {
  assertCan(actor, "settings.price_ranges");
  const data = parse(rangeSchema, input);
  const [{ m }] = await db.select({ m: max(priceRange.displayOrder) }).from(priceRange);
  const [row] = await db
    .insert(priceRange)
    .values({ label: labelFor(data), tagline: data.tagline, minPrice: data.minPrice, maxPrice: data.maxPrice, displayOrder: (m ?? 0) + 1 })
    .returning();
  await writeAudit(db, { actorAdminId: actor.id, action: "price_range.create", entityType: "price_range", entityId: row.id, after: data });
  return row;
}

export async function updatePriceRange(db: DbOrTx, actor: AdminActor, id: number, input: z.input<typeof rangeSchema>) {
  assertCan(actor, "settings.price_ranges");
  const data = parse(rangeSchema, input);
  const before = await load(db, id);
  await db.update(priceRange).set({ label: labelFor(data), tagline: data.tagline, minPrice: data.minPrice, maxPrice: data.maxPrice }).where(eq(priceRange.id, id));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "price_range.update",
    entityType: "price_range",
    entityId: id,
    before: { label: before.label, tagline: before.tagline, minPrice: before.minPrice, maxPrice: before.maxPrice },
    after: data,
  });
}

export async function setPriceRangeStatus(db: DbOrTx, actor: AdminActor, id: number, status: "active" | "inactive") {
  assertCan(actor, "settings.price_ranges");
  await load(db, id);
  await db.update(priceRange).set({ status }).where(eq(priceRange.id, id));
  await writeAudit(db, { actorAdminId: actor.id, action: `price_range.${status === "active" ? "show" : "hide"}`, entityType: "price_range", entityId: id });
}

export async function movePriceRange(db: DbOrTx, actor: AdminActor, id: number, direction: "up" | "down") {
  assertCan(actor, "settings.price_ranges");
  return db.transaction(async (tx) => {
    const ids = (await tx.select({ id: priceRange.id }).from(priceRange).orderBy(asc(priceRange.displayOrder), asc(priceRange.id))).map((r) => r.id);
    const order = moved(ids, id, direction);
    if (!order) return;
    for (const [i, rid] of order.entries()) await tx.update(priceRange).set({ displayOrder: i + 1 }).where(eq(priceRange.id, rid));
    await writeAudit(tx, { actorAdminId: actor.id, action: "price_range.reorder", entityType: "price_range", entityId: id, after: { direction } });
  });
}

/** Ranges are only filters: nothing else refers to them, so deleting one is safe. */
export async function deletePriceRange(db: DbOrTx, actor: AdminActor, id: number) {
  assertCan(actor, "settings.price_ranges");
  const before = await load(db, id);
  await db.delete(priceRange).where(eq(priceRange.id, id));
  await writeAudit(db, { actorAdminId: actor.id, action: "price_range.delete", entityType: "price_range", entityId: id, before: { label: before.label } });
}
