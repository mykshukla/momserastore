import { and, eq, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { category, product } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";
import type { Availability } from "@/modules/catalogue/products";
import { listPublicCategories } from "@/modules/catalogue/public";
import { PAGES } from "@/modules/content/content";
import { readKeys, writeKeys } from "@/modules/settings/store";

/** Public base URL for canonical links, the sitemap and shared images (SITE_URL in production). */
export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** One line of plain text for a meta description: formatting marks removed, at most 155 characters. */
export function excerpt(text: string | null | undefined, max = 155) {
  if (!text) return null;
  const plain = text
    .replace(/^\s*(##|-)\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain || null;
  const cut = plain.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

const AVAILABILITY: Record<Availability, string> = {
  available: "https://schema.org/InStock",
  out_of_stock: "https://schema.org/OutOfStock",
  enquire: "https://schema.org/LimitedAvailability",
};

type ProductForLd = {
  name: string;
  slug: string;
  sku: string | null;
  description: string | null;
  sellingPrice: string;
  availabilityStatus: Availability;
  images: { path: string; alt: string }[];
};

/** schema.org Product (SRS 9.4). The price is the indicative selling price. */
export function productJsonLd(p: ProductForLd, base = siteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.sku ? { sku: p.sku } : {}),
    ...(p.description ? { description: excerpt(p.description, 500) } : {}),
    image: p.images.map((i) => `${base}/media/${i.path}`),
    brand: { "@type": "Brand", name: "Mom's Era Store" },
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: p.sellingPrice,
      availability: AVAILABILITY[p.availabilityStatus],
      url: `${base}/products/${p.slug}`,
    },
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so text can't close the tag. */
export const jsonLdScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** Every public URL: fixed pages, content pages, shown categories and published products. */
export async function sitemapEntries(db: DbOrTx, base = siteUrl()) {
  const parent = alias(category, "parent_category");
  const products = await db
    .select({ slug: product.slug, updatedAt: product.updatedAt })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .leftJoin(parent, eq(parent.id, category.parentId))
    .where(and(eq(product.productStatus, "published"), eq(category.status, "active"), or(isNull(category.parentId), eq(parent.status, "active"))));
  const categories = (await listPublicCategories(db)).flatMap((c) => [c, ...c.children]);
  return [
    ...["/", "/products", "/shop-by-price", "/bulk-enquiry"].map((path) => ({ url: `${base}${path}` })),
    ...Object.values(PAGES).map((p) => ({ url: `${base}${p.path}` })),
    ...categories.map((c) => ({ url: `${base}/category/${c.slug}` })),
    ...products.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updatedAt })),
  ];
}

// ---------- Settings › SEO and social ----------

const KEY = "seo.site_description";

export async function getSeoSettings(db: DbOrTx) {
  return { siteDescription: String((await readKeys(db, [KEY]))(KEY) ?? "") };
}

const seoSchema = z.object({
  siteDescription: z.string().trim().min(20, "Write at least 20 characters.").max(160, "Search engines show about 160 characters; keep it shorter."),
});

export async function updateSeoSettings(db: DbOrTx, actor: AdminActor, input: z.input<typeof seoSchema>) {
  assertCan(actor, "settings.seo");
  const data = parse(seoSchema, input);
  const before = await getSeoSettings(db);
  await writeKeys(db, actor, { [KEY]: data.siteDescription });
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.seo", entityType: "settings", entityId: "seo", before, after: data });
}
