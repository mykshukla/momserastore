import { and, asc, count, desc, eq, ilike, inArray, max, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { availabilityStatus, category, product, productImage, productStatus, productVariant } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { flag, money, optionalMoney, optionalSlug, optionalText, parse, slugify, toPaise } from "./input";

export type ProductStatus = (typeof productStatus.enumValues)[number];
export type Availability = (typeof availabilityStatus.enumValues)[number];

// No maximum price anywhere (CLAUDE.md rule 3): only ₹1 minimum and MRP >= price (D-007).
const productSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a product name.").max(200, "Product name: up to 200 characters."),
    sku: z
      .string()
      .trim()
      .max(60, "SKU: up to 60 characters.")
      .nullish()
      .transform((s) => (s ? s.toUpperCase() : null))
      .default(null),
    slug: optionalSlug,
    description: optionalText(5000),
    specifications: optionalText(3000),
    sellingPrice: money("Selling price"),
    mrp: optionalMoney("MRP"),
    minimumQuantity: z.coerce
      .number({ error: "Minimum quantity must be a whole number, 1 or more." })
      .int("Minimum quantity must be a whole number, 1 or more.")
      .min(1, "Minimum quantity must be a whole number, 1 or more.")
      .max(2_147_483_647, "Minimum quantity is too large to store."),
    categoryId: z.coerce.number().int().positive("Choose a category."),
    availabilityStatus: z.enum(availabilityStatus.enumValues).default("available"),
    isFeatured: flag,
    isNew: flag,
  })
  .refine((p) => toPaise(p.sellingPrice) >= 100, { message: "Selling price must be at least ₹1.", path: ["sellingPrice"] })
  .refine((p) => p.mrp === null || toPaise(p.mrp) >= toPaise(p.sellingPrice), {
    message: "MRP can't be lower than the selling price.",
    path: ["mrp"],
  });
export type ProductInput = z.input<typeof productSchema>;

const variantSchema = z.object({
  variantName: z.string().trim().min(1, "Enter the variant type, for example Colour.").max(50),
  variantValue: z.string().trim().min(1, "Enter the variant value, for example Red.").max(100),
  additionalPrice: optionalMoney("Extra price"),
});

async function load(db: DbOrTx, id: number) {
  const [row] = await db.select().from(product).where(eq(product.id, id));
  if (!row) throw new AppError("not_found", "Product not found.");
  return row;
}

async function checkCategory(db: DbOrTx, categoryId: number) {
  const [c] = await db.select({ id: category.id }).from(category).where(eq(category.id, categoryId));
  if (!c) throw new AppError("invalid", "That category does not exist.");
}

async function checkSku(db: DbOrTx, sku: string | null, exceptId?: number) {
  if (!sku) return;
  const [other] = await db.select({ id: product.id }).from(product).where(eq(product.sku, sku));
  if (other && other.id !== exceptId) throw new AppError("conflict", `Another product already has SKU ${sku}.`);
}

/** Names may repeat, web addresses may not: "steel-bottle", then "steel-bottle-2". */
async function freeSlug(db: DbOrTx, base: string, exceptId?: number) {
  const taken = async (s: string) => {
    const [o] = await db.select({ id: product.id }).from(product).where(eq(product.slug, s));
    return o !== undefined && o.id !== exceptId;
  };
  let slug = base;
  for (let n = 2; await taken(slug); n++) slug = `${base}-${n}`;
  return slug;
}

const snapshot = (p: typeof product.$inferSelect) => ({
  name: p.name,
  sku: p.sku,
  slug: p.slug,
  sellingPrice: p.sellingPrice,
  mrp: p.mrp,
  minimumQuantity: p.minimumQuantity,
  categoryId: p.categoryId,
  availabilityStatus: p.availabilityStatus,
  isFeatured: p.isFeatured,
  isNew: p.isNew,
});

// ---------- List ----------

export const PRODUCT_SORTS = { newest: "Newest first", name: "Name A–Z", price_asc: "Price: low to high", price_desc: "Price: high to low" } as const;
export type ProductSort = keyof typeof PRODUCT_SORTS;

export type ProductFilters = {
  q?: string;
  categoryId?: number;
  status?: ProductStatus;
  availability?: Availability;
  isFeatured?: boolean;
  isNew?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
};

/** Reads list filters from a query string (admin page and API). Unknown values are ignored. */
export function productFiltersFrom(get: (key: string) => string | null | undefined): ProductFilters {
  const one = <T extends string>(v: string | null | undefined, allowed: readonly T[]) => (allowed.includes(v as T) ? (v as T) : undefined);
  return {
    q: get("q")?.slice(0, 100) || undefined,
    categoryId: Number(get("category")) || undefined,
    status: one(get("status"), productStatus.enumValues),
    availability: one(get("availability"), availabilityStatus.enumValues),
    isFeatured: get("featured") === "1" || undefined,
    isNew: get("new") === "1" || undefined,
    sort: one(get("sort"), Object.keys(PRODUCT_SORTS) as ProductSort[]),
    page: Math.max(1, Number(get("page")) || 1),
  };
}

const ORDER: Record<ProductSort, SQL[]> = {
  newest: [desc(product.createdAt), desc(product.id)],
  name: [asc(product.name), asc(product.id)],
  price_asc: [asc(product.sellingPrice), asc(product.id)],
  price_desc: [desc(product.sellingPrice), desc(product.id)],
};

export async function listProducts(db: DbOrTx, actor: AdminActor, f: ProductFilters = {}) {
  assertCan(actor, "products.view");
  const where: SQL[] = [];
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`; // the search text is matched literally
    where.push(or(ilike(product.name, like), ilike(product.sku, like))!);
  }
  if (f.categoryId) {
    // A top category includes its subcategories (D-007).
    const children = db.select({ id: category.id }).from(category).where(eq(category.parentId, f.categoryId));
    where.push(or(eq(product.categoryId, f.categoryId), inArray(product.categoryId, children))!);
  }
  if (f.status) where.push(eq(product.productStatus, f.status));
  if (f.availability) where.push(eq(product.availabilityStatus, f.availability));
  if (f.isFeatured) where.push(eq(product.isFeatured, true));
  if (f.isNew) where.push(eq(product.isNew, true));
  const filter = and(...where);

  const pageSize = f.pageSize ?? 25;
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const [{ total }] = await db.select({ total: count() }).from(product).where(filter);
  const rows = await db
    .select({
      id: product.id,
      name: product.name,
      sku: product.sku,
      sellingPrice: product.sellingPrice,
      mrp: product.mrp,
      minimumQuantity: product.minimumQuantity,
      productStatus: product.productStatus,
      availabilityStatus: product.availabilityStatus,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      categoryName: category.name,
      thumbnail: sql<string | null>`(select ${productImage.imagePath} from ${productImage}
        where ${productImage.productId} = ${product.id} order by ${productImage.displayOrder}, ${productImage.id} limit 1)`,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .where(filter)
    .orderBy(...ORDER[f.sort ?? "newest"])
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { rows, total, page, pageSize };
}

export async function getProduct(db: DbOrTx, actor: AdminActor, id: number) {
  assertCan(actor, "products.view");
  const p = await load(db, id);
  const images = await db
    .select()
    .from(productImage)
    .where(eq(productImage.productId, id))
    .orderBy(asc(productImage.displayOrder), asc(productImage.id));
  const variants = await db
    .select()
    .from(productVariant)
    .where(eq(productVariant.productId, id))
    .orderBy(asc(productVariant.displayOrder), asc(productVariant.id));
  return { ...p, images, variants };
}

// ---------- Create, edit, status ----------

export async function createProduct(db: DbOrTx, actor: AdminActor, input: ProductInput) {
  assertCan(actor, "products.edit");
  const data = parse(productSchema, input);
  return db.transaction(async (tx) => {
    await checkCategory(tx, data.categoryId);
    await checkSku(tx, data.sku);
    const slug = await freeSlug(tx, data.slug ?? slugify(data.name, "product"));
    const [row] = await tx.insert(product).values({ ...data, slug }).returning();
    await writeAudit(tx, { actorAdminId: actor.id, action: "product.create", entityType: "product", entityId: row.id, after: snapshot(row) });
    return row;
  });
}

/** Replaces the product's details (a full form or a PUT). Status changes go through setProductStatus. */
export async function updateProduct(db: DbOrTx, actor: AdminActor, id: number, input: ProductInput) {
  assertCan(actor, "products.edit");
  const data = parse(productSchema, input);
  return db.transaction(async (tx) => {
    const before = await load(tx, id);
    await checkCategory(tx, data.categoryId);
    await checkSku(tx, data.sku, id);
    let slug = before.slug;
    if (data.slug && data.slug !== before.slug) {
      if ((await freeSlug(tx, data.slug, id)) !== data.slug) throw new AppError("conflict", "Another product already uses this web address.");
      slug = data.slug;
    }
    const [row] = await tx
      .update(product)
      .set({ ...data, slug })
      .where(eq(product.id, id))
      .returning();
    await writeAudit(tx, {
      actorAdminId: actor.id,
      action: "product.update",
      entityType: "product",
      entityId: id,
      before: snapshot(before),
      after: snapshot(row),
    });
    return row;
  });
}

const STATUS_ACTION: Record<ProductStatus, string> = { published: "product.publish", draft: "product.draft", inactive: "product.deactivate" };

export async function setProductStatus(db: DbOrTx, actor: AdminActor, id: number, status: ProductStatus) {
  assertCan(actor, "products.publish");
  if (!productStatus.enumValues.includes(status)) throw new AppError("invalid", "Unknown status.");
  const before = await load(db, id);
  if (before.productStatus === status) return before;
  const [row] = await db.update(product).set({ productStatus: status }).where(eq(product.id, id)).returning();
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: STATUS_ACTION[status],
    entityType: "product",
    entityId: id,
    before: { status: before.productStatus },
    after: { status },
  });
  return row;
}

// ---------- Variants ----------

export async function addVariant(db: DbOrTx, actor: AdminActor, productId: number, input: z.input<typeof variantSchema>) {
  assertCan(actor, "products.edit");
  const data = parse(variantSchema, input);
  await load(db, productId);
  const [{ m }] = await db.select({ m: max(productVariant.displayOrder) }).from(productVariant).where(eq(productVariant.productId, productId));
  const [row] = await db
    .insert(productVariant)
    .values({ ...data, productId, displayOrder: (m ?? 0) + 1 })
    .returning();
  await writeAudit(db, { actorAdminId: actor.id, action: "product.variant_add", entityType: "product", entityId: productId, after: data });
  return row;
}

async function loadVariant(db: DbOrTx, variantId: number) {
  const [v] = await db.select().from(productVariant).where(eq(productVariant.id, variantId));
  if (!v) throw new AppError("not_found", "Variant not found.");
  return v;
}

export async function setVariantStatus(db: DbOrTx, actor: AdminActor, variantId: number, status: "active" | "inactive") {
  assertCan(actor, "products.edit");
  const v = await loadVariant(db, variantId);
  await db.update(productVariant).set({ status }).where(eq(productVariant.id, variantId));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: status === "active" ? "product.variant_activate" : "product.variant_deactivate",
    entityType: "product",
    entityId: v.productId,
    after: { variant: `${v.variantName}: ${v.variantValue}` },
  });
}

export async function deleteVariant(db: DbOrTx, actor: AdminActor, variantId: number) {
  assertCan(actor, "products.edit");
  const v = await loadVariant(db, variantId);
  await db.delete(productVariant).where(eq(productVariant.id, variantId));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "product.variant_delete",
    entityType: "product",
    entityId: v.productId,
    before: { variant: `${v.variantName}: ${v.variantValue}`, additionalPrice: v.additionalPrice },
  });
}
