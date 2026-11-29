import type { Metadata } from "next";
import Link from "next/link";
import * as data from "../../_data";
import { pageMeta } from "../../_ui/meta";
import { notFound } from "next/navigation";
import { Filters, queryOf } from "../../_ui/filters";
import { ProductGrid } from "../../_ui/product-grid";
import { site } from "../../_ui/styles";
import { publicFiltersFrom } from "@/modules/catalogue/public";
import { excerpt } from "@/modules/seo/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const slug = (await params).slug;
  const c = await data.categoryBySlug(slug);
  if (!c) return { title: "Not found", robots: { index: false } };
  return pageMeta({ title: c.name, description: excerpt(c.description) ?? `Shop ${c.name} at Mom's Era Store. Send one enquiry for many products.`, path: `/category/${slug}` });
}

/** A category or subcategory page. A top category also lists its subcategories' products (D-007). */
export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const category = await data.categoryBySlug((await params).slug);
  if (!category) notFound();
  const query = queryOf(await searchParams);
  const filters = { ...publicFiltersFrom((k) => query[k]), categoryId: category.id };
  const [result, priceRanges, blocked] = await Promise.all([data.products(filters), data.priceRanges(), data.blockedAvailability()]);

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
      <ProductGrid result={result} query={query} blocked={blocked} />
    </div>
  );
}
