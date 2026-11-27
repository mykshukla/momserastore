import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { DbOrTx } from "@/db";
import { category, priceRange, product, productImage, productVariant } from "@/db/schema";
import { PRODUCT_SORTS, type Availability, type ProductSort } from "./products";

// Everything the public site and public API may show. Only published products in an active
// category whose parent (if any) is also active (D-007). Never customer data (CLAUDE.md rule 8).

const parent = alias(category, "parent_category");

/** The category is shown, and so is its parent if it has one. */
const categoryShown = and(eq(category.status, "active"), or(isNull(category.parentId), eq(parent.status, "active")));
const productShown = and(eq(product.productStatus, "published"), categoryShown);

const firstImage = sql<{ path: string; alt: string } | null>`(select json_build_object('path', ${productImage.imagePath}, 'alt', ${productImage.altText})
  from ${productImage} where ${productImage.productId} = ${product.id} order by ${productImage.displayOrder}, ${productImage.id} limit 1)`;

// ---------- Categories ----------

export async function listPublicCategories(db: DbOrTx) {
  const rows = await db
    .select({ id: category.id, name: category.name, slug: category.slug, description: category.description, parentId: category.parentId })
    .from(category)
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(categoryShown)
    .orderBy(asc(category.displayOrder), asc(category.name), asc(category.id));
  const strip = (c: (typeof rows)[number]) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description });
  return rows
    .filter((r) => r.parentId === null)
    .map((top) => ({ ...strip(top), children: rows.filter((r) => r.parentId === top.id).map(strip) }));
}

/** A shown category by its web address, with its parent (for a subcategory) or its subcategories. */
export async function getPublicCategory(db: DbOrTx, slug: string) {
  const [c] = await db
    .select({ id: category.id, name: category.name, slug: category.slug, description: category.description, parentId: category.parentId })
    .from(category)
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(and(eq(category.slug, slug), categoryShown));
  if (!c) return null;
  const tree = await listPublicCategories(db);
  const top = tree.find((t) => t.id === (c.parentId ?? c.id));
  const { parentId, ...rest } = c;
  return {
    ...rest,
    parent: parentId && top ? { id: top.id, name: top.name, slug: top.slug } : null,
    children: parentId ? [] : (top?.children ?? []),
  };
}

// ---------- Products ----------

export type PublicProductFilters = {
  q?: string;
  categoryId?: number;
  priceRangeId?: number;
  availability?: Availability;
  isFeatured?: boolean;
  isNew?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
};

const ORDER: Record<ProductSort, SQL[]> = {
  newest: [desc(product.createdAt), desc(product.id)],
  name: [asc(product.name), asc(product.id)],
  price_asc: [asc(product.sellingPrice), asc(product.id)],
  price_desc: [desc(product.sellingPrice), desc(product.id)],
};

/** Reads public list filters from a query string. Unknown values are ignored. */
export function publicFiltersFrom(get: (key: string) => string | null | undefined): PublicProductFilters {
  const sort = get("sort");
  const availability = get("availability");
  return {
    q: get("q")?.trim().slice(0, 100) || undefined,
    categoryId: Number(get("category")) || undefined,
    priceRangeId: Number(get("price")) || undefined,
    availability: ["available", "out_of_stock", "enquire"].includes(availability ?? "") ? (availability as Availability) : undefined,
    isFeatured: get("featured") === "1" || undefined,
    isNew: get("new") === "1" || undefined,
    sort: sort && sort in PRODUCT_SORTS ? (sort as ProductSort) : undefined,
    page: Math.max(1, Math.floor(Number(get("page")) || 1)),
  };
}

export async function listPublicProducts(db: DbOrTx, f: PublicProductFilters = {}) {
  const where: (SQL | undefined)[] = [productShown];
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, "\\$&")}%`; // matched literally
    where.push(or(ilike(product.name, like), ilike(product.sku, like)));
  }
  if (f.categoryId) where.push(or(eq(category.id, f.categoryId), eq(category.parentId, f.categoryId)));
  if (f.priceRangeId) {
    const [range] = await db
      .select()
      .from(priceRange)
      .where(and(eq(priceRange.id, f.priceRangeId), eq(priceRange.status, "active")));
    if (range) {
      where.push(gte(product.sellingPrice, range.minPrice));
      if (range.maxPrice !== null) where.push(lte(product.sellingPrice, range.maxPrice)); // null: no upper limit
    }
  }
  if (f.availability) where.push(eq(product.availabilityStatus, f.availability));
  if (f.isFeatured) where.push(eq(product.isFeatured, true));
  if (f.isNew) where.push(eq(product.isNew, true));
  const filter = and(...where);

  const pageSize = f.pageSize ?? 24;
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const base = () => db.select({ n: count() }).from(product).innerJoin(category, eq(category.id, product.categoryId)).leftJoin(parent, eq(parent.id, category.parentId));
  const [{ n: total }] = await base().where(filter);
  const rows = await db
    .select({
      id: product.id,
      slug: product.slug,
      name: product.name,
      sellingPrice: product.sellingPrice,
      mrp: product.mrp,
      minimumQuantity: product.minimumQuantity,
      availabilityStatus: product.availabilityStatus,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      image: firstImage,
      hasVariants: sql<boolean>`exists(select 1 from ${productVariant}
        where ${productVariant.productId} = ${product.id} and ${productVariant.status} = 'active')`,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(filter)
    .orderBy(...ORDER[f.sort ?? "newest"])
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { rows, total, page, pageSize };
}

/** One shown product by id or web address, with images, active variants and its category path. */
export async function getPublicProduct(db: DbOrTx, by: { id: number } | { slug: string }) {
  const [p] = await db
    .select({
      id: product.id,
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      description: product.description,
      sellingPrice: product.sellingPrice,
      mrp: product.mrp,
      minimumQuantity: product.minimumQuantity,
      availabilityStatus: product.availabilityStatus,
      isFeatured: product.isFeatured,
      isNew: product.isNew,
      categoryId: category.id,
      categoryName: category.name,
      categorySlug: category.slug,
      parentId: parent.id,
      parentName: parent.name,
      parentSlug: parent.slug,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(and(productShown, "id" in by ? eq(product.id, by.id) : eq(product.slug, by.slug)));
  if (!p) return null;

  const [images, variants] = await Promise.all([
    db
      .select({ path: productImage.imagePath, alt: productImage.altText })
      .from(productImage)
      .where(eq(productImage.productId, p.id))
      .orderBy(asc(productImage.displayOrder), asc(productImage.id)),
    db
      .select({ id: productVariant.id, name: productVariant.variantName, value: productVariant.variantValue, additionalPrice: productVariant.additionalPrice })
      .from(productVariant)
      .where(and(eq(productVariant.productId, p.id), eq(productVariant.status, "active")))
      .orderBy(asc(productVariant.displayOrder), asc(productVariant.id)),
  ]);
  const { categoryId, categoryName, categorySlug, parentId, parentName, parentSlug, ...rest } = p;
  return {
    ...rest,
    category: {
      id: categoryId,
      name: categoryName,
      slug: categorySlug,
      parent: parentId ? { id: parentId, name: parentName!, slug: parentSlug! } : null,
    },
    images,
    variants,
  };
}

/**
 * Prices, MOQ and active variants of the given products, read fresh for an enquiry (SRS 4.2).
 * Products that are not public are simply missing from the result.
 */
export async function loadEnquirableProducts(db: DbOrTx, ids: number[]) {
  if (ids.length === 0) return [];
  const products = await db
    .select({
      id: product.id,
      slug: product.slug,
      name: product.name,
      sellingPrice: product.sellingPrice,
      minimumQuantity: product.minimumQuantity,
      availabilityStatus: product.availabilityStatus,
      image: firstImage,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(and(productShown, inArray(product.id, ids)));
  const variants = await db
    .select({
      id: productVariant.id,
      productId: productVariant.productId,
      name: productVariant.variantName,
      value: productVariant.variantValue,
      additionalPrice: productVariant.additionalPrice,
    })
    .from(productVariant)
    .where(and(inArray(productVariant.productId, ids), eq(productVariant.status, "active")))
    .orderBy(asc(productVariant.displayOrder), asc(productVariant.id));
  return products.map((p) => ({ ...p, variants: variants.filter((v) => v.productId === p.id) }));
}

// ---------- Price ranges (SRS 3.3) ----------

/** Active ranges in display order. A null maxPrice means "and above": no upper limit. */
export async function listPublicPriceRanges(db: DbOrTx) {
  return db
    .select({ id: priceRange.id, label: priceRange.label, minPrice: priceRange.minPrice, maxPrice: priceRange.maxPrice })
    .from(priceRange)
    .where(eq(priceRange.status, "active"))
    .orderBy(asc(priceRange.displayOrder), asc(priceRange.minPrice));
}
