import type { Metadata } from "next";
import { Filters, queryOf } from "../_ui/filters";
import { ProductGrid } from "../_ui/product-grid";
import { site } from "../_ui/styles";
import { db } from "@/db";
import { getEnquiryRules } from "@/modules/settings/enquiry-rules";
import { listPublicCategories, listPublicPriceRanges, listPublicProducts, publicFiltersFrom } from "@/modules/catalogue/public";

// shortcut: reads the database on every request (always fresh after an admin change); add caching in S3.2.
export const instant = false;
export const metadata: Metadata = { title: "All products | Mom's Era Store" };

export default async function AllProductsPage({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const query = queryOf(sp);
  const filters = publicFiltersFrom((k) => query[k]);
  const [result, categories, priceRanges, rules] = await Promise.all([
    listPublicProducts(db, filters),
    listPublicCategories(db),
    listPublicPriceRanges(db),
    getEnquiryRules(db),
  ]);
  return (
    <div className="space-y-5">
      <h1 className={site.h1}>All products</h1>
      <Filters filters={filters} categories={categories} priceRanges={priceRanges} />
      <ProductGrid result={result} query={query} blocked={rules.blockedAvailability} />
    </div>
  );
}
