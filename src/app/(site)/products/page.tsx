import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { queryOf, ShopHeader, ShopLayout, ShopSidebar } from "../_ui/filters";
import { ProductGrid } from "../_ui/product-grid";
import { site } from "../_ui/styles";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";
import { publicFiltersFrom } from "@/modules/catalogue/public";

export const instant = false;

// Filtered and paged views all point search engines at the plain list.
export async function generateMetadata(): Promise<Metadata> {
  await connection(); // read settings at request time, never at build time
  return pageMeta({ title: "All products", description: (await data.seo()).siteDescription, path: "/products" });
}

export default async function AllProductsPage({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const query = queryOf(sp);
  const filters = publicFiltersFrom((k) => query[k]);
  const [result, categories, priceRanges, blocked] = await Promise.all([data.products(filters), data.categories(), data.priceRanges(), data.blockedAvailability()]);
  const title = filters.q ? `Results for “${filters.q}”` : filters.isFeatured ? "Featured" : filters.isNew ? "New arrivals" : "All products";
  return (
    <div className={`${site.container} pb-14 pt-6`}>
      <ShopHeader
        title={title}
        total={result.total}
        query={query}
        filters={filters}
        crumbs={
          <>
            <Link href="/" className={site.link}>
              Home
            </Link>{" "}
            / All products
          </>
        }
      />
      <ShopLayout sidebar={<ShopSidebar query={query} filters={filters} categories={categories} priceRanges={priceRanges} />}>
        <ProductGrid result={result} query={query} blocked={blocked} />
      </ShopLayout>
    </div>
  );
}
