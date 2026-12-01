import type { Metadata } from "next";
import Link from "next/link";
import * as data from "../../_data";
import { pageMeta } from "../../_ui/meta";
import { notFound } from "next/navigation";
import { queryOf, ShopHeader, ShopLayout, ShopSidebar } from "../../_ui/filters";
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
  const [result, categories, priceRanges, blocked] = await Promise.all([data.products(filters), data.categories(), data.priceRanges(), data.blockedAvailability()]);

  return (
    <div className={`${site.container} pb-14 pt-6`}>
      <ShopHeader
        title={category.name}
        total={result.total}
        query={query}
        filters={filters}
        crumbs={
          <ol className="flex flex-wrap gap-1">
            <li>
              <Link href="/" className={site.link}>
                Home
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
        }
      />
      {category.description && <p className="-mt-2 mb-5 max-w-prose text-muted-dark">{category.description}</p>}
      <ShopLayout
        sidebar={<ShopSidebar query={query} filters={filters} categories={categories} currentCategory={{ id: category.id, slug: category.slug }} priceRanges={priceRanges} />}
      >
        <ProductGrid result={result} query={query} blocked={blocked} />
      </ShopLayout>
    </div>
  );
}
