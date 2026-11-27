import Link from "next/link";
import { notFound } from "next/navigation";
import { Filters, queryOf } from "../../_ui/filters";
import { ProductGrid } from "../../_ui/product-grid";
import { site } from "../../_ui/styles";
import { db } from "@/db";
import { getEnquiryRules } from "@/modules/settings/enquiry-rules";
import { getPublicCategory, listPublicPriceRanges, listPublicProducts, publicFiltersFrom } from "@/modules/catalogue/public";

export const instant = false;

/** A category or subcategory page. A top category also lists its subcategories' products (D-007). */
export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const category = await getPublicCategory(db, (await params).slug);
  if (!category) notFound();
  const query = queryOf(await searchParams);
  const filters = { ...publicFiltersFrom((k) => query[k]), categoryId: category.id };
  const [result, priceRanges, rules] = await Promise.all([listPublicProducts(db, filters), listPublicPriceRanges(db), getEnquiryRules(db)]);

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex flex-wrap gap-1 text-neutral-700">
          <li>
            <Link href="/products" className={site.link}>
              All products
            </Link>
          </li>
          {category.parent && (
            <li>
              <span aria-hidden="true">/ </span>
              <Link href={`/category/${category.parent.slug}`} className={site.link}>
                {category.parent.name}
              </Link>
            </li>
          )}
          <li aria-current="page">
            <span aria-hidden="true">/ </span>
            {category.name}
          </li>
        </ol>
      </nav>
      <div>
        <h1 className={site.h1}>{category.name}</h1>
        {category.description && <p className="mt-2 max-w-prose text-neutral-700">{category.description}</p>}
      </div>
      {category.children.length > 0 && (
        <nav aria-label="Subcategories">
          <ul className="flex flex-wrap gap-2">
            {category.children.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className={`${site.focus} block rounded-full bg-brand-blush px-3 py-1 text-sm text-brand-deep-purple hover:bg-purple-100`}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Filters filters={filters} priceRanges={priceRanges} />
      <ProductGrid result={result} query={query} blocked={rules.blockedAvailability} />
    </div>
  );
}
