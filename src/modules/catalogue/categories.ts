import { asc, count, eq, isNull, max } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { category, product } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan, can } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { moved, optionalSlug, optionalText, parse, slugify } from "./input";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100, "Category name: up to 100 characters."),
  slug: optionalSlug,
  parentId: z
    .union([z.coerce.number().int().positive(), z.literal(""), z.null(), z.undefined()])
    .transform((v) => (typeof v === "number" ? v : null))
    .default(null),
  description: optionalText(1000),
});
type CategoryInput = z.input<typeof categorySchema>;

const siblingsOf = (parentId: number | null) => (parentId === null ? isNull(category.parentId) : eq(category.parentId, parentId));

async function load(db: DbOrTx, id: number) {
  const [row] = await db.select().from(category).where(eq(category.id, id));
  if (!row) throw new AppError("not_found", "Category not found.");
  return row;
}

/** D-007: two levels only. The parent must be a top category, and a category with children stays on top. */
async function checkParent(db: DbOrTx, parentId: number | null, selfId?: number) {
  if (parentId === null) return;
  if (parentId === selfId) throw new AppError("invalid", "A category can't be its own parent.");
  const [parent] = await db.select().from(category).where(eq(category.id, parentId));
  if (!parent) throw new AppError("invalid", "That parent category does not exist.");
  if (parent.parentId !== null) throw new AppError("invalid", "Only two levels are allowed: a subcategory can't have subcategories.");
  if (selfId !== undefined) {
    const [{ n }] = await db.select({ n: count() }).from(category).where(eq(category.parentId, selfId));
    if (n > 0) throw new AppError("invalid", "This category has subcategories, so it can't become a subcategory.");
  }
}

async function ensureSlugFree(db: DbOrTx, slug: string, exceptId?: number) {
  const [other] = await db.select({ id: category.id }).from(category).where(eq(category.slug, slug));
  if (other && other.id !== exceptId) throw new AppError("conflict", "Another category already uses this name or web address.");
}

async function nextOrder(db: DbOrTx, parentId: number | null) {
  const [{ m }] = await db.select({ m: max(category.displayOrder) }).from(category).where(siblingsOf(parentId));
  return (m ?? 0) + 1;
}

/** Every category, each top category followed by its subcategories, in display order. */
export async function listCategories(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, can(actor, "categories.manage") ? "categories.manage" : "products.view");
  const rows = await db
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      description: category.description,
      status: category.status,
      displayOrder: category.displayOrder,
      products: count(product.id),
    })
    .from(category)
    .leftJoin(product, eq(product.categoryId, category.id))
    .groupBy(category.id)
    .orderBy(asc(category.displayOrder), asc(category.name), asc(category.id));
  return rows.filter((r) => r.parentId === null).flatMap((top) => [top, ...rows.filter((r) => r.parentId === top.id)]);
}

export async function getCategory(db: DbOrTx, actor: AdminActor, id: number) {
  assertCan(actor, "categories.manage");
  return load(db, id);
}

export async function createCategory(db: DbOrTx, actor: AdminActor, input: CategoryInput) {
  assertCan(actor, "categories.manage");
  const data = parse(categorySchema, input);
  return db.transaction(async (tx) => {
    await checkParent(tx, data.parentId);
    const slug = data.slug ?? slugify(data.name, "category");
    await ensureSlugFree(tx, slug);
    const [row] = await tx
      .insert(category)
      .values({ ...data, slug, displayOrder: await nextOrder(tx, data.parentId) })
      .returning();
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: "category.create",
      entityType: "category",
      entityId: row.id,
      after: { name: row.name, slug, parentId: row.parentId },
    });
    return row;
  });
}

export async function updateCategory(db: DbOrTx, actor: AdminActor, id: number, input: CategoryInput) {
  assertCan(actor, "categories.manage");
  const data = parse(categorySchema, input);
  return db.transaction(async (tx) => {
    const before = await load(tx, id);
    await checkParent(tx, data.parentId, id);
    const slug = data.slug ?? before.slug;
    if (slug !== before.slug) await ensureSlugFree(tx, slug, id);
    const displayOrder = data.parentId === before.parentId ? before.displayOrder : await nextOrder(tx, data.parentId);
    await tx.update(category).set({ ...data, slug, displayOrder }).where(eq(category.id, id));
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: "category.update",
      entityType: "category",
      entityId: id,
      before: { name: before.name, slug: before.slug, parentId: before.parentId, description: before.description },
      after: { name: data.name, slug, parentId: data.parentId, description: data.description },
    });
  });
}

/** D-007: an inactive category hides itself and all its products from the public site (S1.5). */
export async function setCategoryStatus(db: DbOrTx, actor: AdminActor, id: number, status: "active" | "inactive") {
  assertCan(actor, "categories.manage");
  const before = await load(db, id);
  await db.update(category).set({ status }).where(eq(category.id, id));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: status === "active" ? "category.activate" : "category.deactivate",
    entityType: "category",
    entityId: id,
    before: { status: before.status },
    after: { status },
  });
}

/** Moves a category one place up or down among its siblings. */
export async function moveCategory(db: DbOrTx, actor: AdminActor, id: number, direction: "up" | "down") {
  assertCan(actor, "categories.manage");
  return db.transaction(async (tx) => {
    const row = await load(tx, id);
    const siblings = await tx
      .select({ id: category.id })
      .from(category)
      .where(siblingsOf(row.parentId))
      .orderBy(asc(category.displayOrder), asc(category.name), asc(category.id));
    const order = moved(
      siblings.map((s) => s.id),
      id,
      direction,
    );
    if (!order) return;
    for (const [i, sid] of order.entries()) {
      await tx.update(category).set({ displayOrder: i + 1 }).where(eq(category.id, sid));
    }
    await writeAudit(tx, { actorAdminId: actor.id, action: "category.reorder", entityType: "category", entityId: id, after: { direction } });
  });
}
