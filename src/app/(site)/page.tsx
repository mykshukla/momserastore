import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import * as data from "./_data";
import { pageMeta } from "./_ui/meta";
import { ProductGrid } from "./_ui/product-grid";
import { site } from "./_ui/styles";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const meta = pageMeta({ title: "Mom's Era Store", description: (await data.seo()).siteDescription, path: "/" });
  return { ...meta, title: { absolute: "Mom's Era Store | The Era of Care." } };
}

/** SRS 3.1: the nine home sections (header and footer come from the layout). All text is from Content. */
export default async function Home() {
  await connection(); // read the database on each request, never at build time
  const [home, categories, ranges, featured, newArrivals, blocked] = await Promise.all([
    data.home(),
    data.categories(),
    data.priceRanges(),
    data.products({ isFeatured: true, pageSize: 8 }),
    data.products({ isNew: true, pageSize: 8 }),
    data.blockedAvailability(),
  ]);

  return (
    <div className="space-y-12">
      {/* 2. Hero banner */}
      <section aria-labelledby="hero" className="grid items-center gap-6 overflow-hidden rounded-2xl bg-brand-blush md:grid-cols-2">
        <div className="space-y-4 p-6 md:p-10">
          <h1 id="hero" className="text-3xl font-semibold text-brand-deep-purple md:text-4xl">
            {home.heroHeadline}
          </h1>
          <p className="text-neutral-800">{home.heroText}</p>
          <Link href="/products" className={site.button}>
            Browse all products
          </Link>
        </div>
        {home.heroImage && (
          <div className="relative aspect-[4/3] md:h-full">
            <Image src={`/media/${home.heroImage.path}`} alt={home.heroImage.alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
        )}
      </section>

      {/* 3. Shop by category */}
      {categories.length > 0 && (
        <section aria-labelledby="by-category" className="space-y-3">
          <h2 id="by-category" className={site.h2}>
            Shop by category
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/category/${c.slug}`}
                  className={`${site.card} ${site.focus} flex h-full items-center justify-center p-4 text-center font-medium text-brand-deep-purple hover:border-brand-purple`}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Shop by price */}
      {ranges.length > 0 && (
        <section aria-labelledby="by-price" className="space-y-3">
          <h2 id="by-price" className={site.h2}>
            Shop by price
          </h2>
          <ul className="flex flex-wrap gap-2">
            {ranges.map((r) => (
              <li key={r.id}>
                <Link href={`/products?price=${r.id}`} className={`${site.focus} block rounded-full bg-brand-blush px-4 py-2 font-medium text-brand-deep-purple hover:bg-purple-100`}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. Featured */}
      {featured.rows.length > 0 && (
        <section aria-labelledby="featured" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="featured" className={site.h2}>
              Featured products
            </h2>
            <Link href="/products?featured=1" className={`${site.link} text-sm`}>
              See all
            </Link>
          </div>
          <ProductGrid result={{ ...featured, total: featured.rows.length }} query={{}} blocked={blocked} />
        </section>
      )}

      {/* 6. New arrivals */}
      {newArrivals.rows.length > 0 && (
        <section aria-labelledby="new-arrivals" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="new-arrivals" className={site.h2}>
              New arrivals
            </h2>
            <Link href="/products?new=1" className={`${site.link} text-sm`}>
              See all
            </Link>
          </div>
          <ProductGrid result={{ ...newArrivals, total: newArrivals.rows.length }} query={{}} blocked={blocked} />
        </section>
      )}

      {/* 7. Bulk and return gifts */}
      <section aria-labelledby="bulk" className="space-y-3 rounded-2xl bg-brand-deep-purple p-6 text-white md:p-10">
        <h2 id="bulk" className="text-xl font-semibold">
          {home.bulkTitle}
        </h2>
        <p className="max-w-prose text-purple-100">{home.bulkText}</p>
        <Link href="/bulk-enquiry" className={`${site.focus} inline-flex rounded-md bg-white px-4 py-2 text-sm font-medium text-brand-deep-purple hover:bg-brand-blush`}>
          Send a bulk enquiry
        </Link>
      </section>

      {/* 8. Why Mom's Era */}
      <section aria-labelledby="why" className="space-y-3">
        <h2 id="why" className={site.h2}>
          {home.whyTitle}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {home.whyPoints.map((p) => (
            <li key={p} className={`${site.card} p-4`}>
              {p}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
