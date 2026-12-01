import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Fragment } from "react";
import * as data from "./_data";
import { pageMeta } from "./_ui/meta";
import { ProductRow } from "./_ui/product-grid";
import { site } from "./_ui/styles";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const meta = pageMeta({ title: "Mom's Era Store", description: (await data.seo()).siteDescription, path: "/" });
  return { ...meta, title: { absolute: "Mom's Era Store | The Era of Care." } };
}

/** Words between *stars* in the headline are shown in italic purple, as in the design. */
function Headline({ text }: { text: string }) {
  return (
    <>
      {text.split("*").map((part, i) =>
        i % 2 ? (
          <em key={i} className="text-grape">
            {part}
          </em>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

const count = (n: number) => `${n} product${n === 1 ? "" : "s"}`;

function SectionHead({ id, title, href, more }: { id: string; title: string; href: string; more: string }) {
  return (
    <div className="mb-4 flex items-baseline gap-3">
      <h2 id={id} className={site.h2}>
        {title}
      </h2>
      <Link href={href} className={`${site.more} ml-auto`}>
        {more} →
      </Link>
    </div>
  );
}

/** SRS 3.1: the home sections, laid out as in the owner's design reference (D-020). All text is from Content. */
export default async function Home() {
  await connection(); // read the database on each request, never at build time
  const [home, categories, ranges, featured, newArrivals, blocked] = await Promise.all([
    data.home(),
    data.categories(),
    data.priceRanges(),
    data.products({ isFeatured: true, pageSize: 4 }),
    data.products({ isNew: true, pageSize: 4 }),
    data.blockedAvailability(),
  ]);
  // "Title: description" per line; a line without a colon is a title only.
  const whys = home.whyPoints.map((p) => {
    const i = p.indexOf(":");
    return i > 0 ? { title: p.slice(0, i).trim(), text: p.slice(i + 1).trim() } : { title: p, text: "" };
  });

  return (
    <>
      {/* 2. Hero banner */}
      <section aria-labelledby="hero" className="bg-rose">
        <div className={`${site.container} grid items-center gap-8 py-11 md:grid-cols-2`}>
          <div className="flex flex-col gap-4">
            {home.heroKicker && <span className={site.kicker}>{home.heroKicker}</span>}
            <h1 id="hero" className="font-serif text-[clamp(40px,5.4vw,64px)] font-normal leading-[1.02] text-plum [text-wrap:balance]">
              <Headline text={home.heroHeadline} />
            </h1>
            <p className="max-w-[460px] text-[16.5px] text-muted-dark [text-wrap:pretty]">{home.heroText}</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/products" className={site.button}>
                Browse products
              </Link>
              <Link href="/bulk-enquiry" className={`${site.buttonOutline} bg-transparent`}>
                Plan return gifts
              </Link>
            </div>
          </div>
          <div className="relative aspect-[5/4] overflow-hidden rounded-3xl">
            {home.heroImage ? (
              <Image src={`/media/${home.heroImage.path}`} alt={home.heroImage.alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            ) : (
              <span className="placeholder-stripes absolute inset-0 flex items-center justify-center">
                <Image src="/brand/momscare-logo.png" alt="" width={1254} height={1254} className="size-1/2 rounded-full" />
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 3. Shop by category */}
      {categories.length > 0 && (
        <section aria-labelledby="by-category" className={`${site.container} pb-2 pt-11`}>
          <SectionHead id="by-category" title="Shop by category" href="/products" more="All products" />
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className={`${site.focus} group flex flex-col gap-2 rounded-2xl`}>
                  <span className="relative block aspect-square overflow-hidden rounded-full bg-rose">
                    {c.image ? (
                      <Image src={`/media/${c.image.path}`} alt="" fill sizes="(min-width: 640px) 170px, 45vw" className="object-cover transition-transform group-hover:scale-105" />
                    ) : (
                      <span className="placeholder-stripes absolute inset-0" />
                    )}
                  </span>
                  <span className="text-center">
                    <span className="block font-bold text-plum group-hover:text-grape">{c.name}</span>
                    <span className="block text-[12.5px] tabular-nums text-muted">{count(c.productCount)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Shop by price */}
      {ranges.length > 0 && (
        <section aria-labelledby="by-price" className={`${site.container} pb-2 pt-9`}>
          <h2 id="by-price" className={`${site.h2} mb-4`}>
            Shop by price
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
            {ranges.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/products?price=${r.id}`}
                  className={`${site.focus} flex h-full flex-col gap-0.5 rounded-2xl border border-line bg-white p-[18px] hover:border-grape hover:bg-[#fdf9fe]`}
                >
                  {r.tagline && <span className={site.overline}>{r.tagline}</span>}
                  <span className="font-serif text-[28px] tabular-nums text-grape">{r.label}</span>
                  <span className="text-[13px] tabular-nums text-muted">{count(r.productCount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. Featured */}
      {featured.rows.length > 0 && (
        <section aria-labelledby="featured" className={`${site.container} pb-2 pt-10`}>
          <SectionHead id="featured" title="Featured" href="/products?featured=1" more="See all" />
          <ProductRow rows={featured.rows} blocked={blocked} wide />
        </section>
      )}

      {/* 6. New arrivals */}
      {newArrivals.rows.length > 0 && (
        <section aria-labelledby="new-arrivals" className={`${site.container} pb-2 pt-10`}>
          <SectionHead id="new-arrivals" title="New arrivals" href="/products?new=1" more="See all" />
          <ProductRow rows={newArrivals.rows} blocked={blocked} wide />
        </section>
      )}

      {/* 7. Bulk and return gifts */}
      <section aria-labelledby="bulk" className={`${site.container} mt-12`}>
        <div className="grid items-center gap-6 rounded-3xl bg-plum p-8 text-white md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold uppercase tracking-[.1em] text-peach-soft">Bulk &amp; return gifts</span>
            <h2 id="bulk" className="font-serif text-4xl font-normal leading-[1.1]">
              {home.bulkTitle}
            </h2>
            <p className="max-w-[460px] text-mist">{home.bulkText}</p>
            <Link href="/bulk-enquiry" className={`${site.focus} inline-flex h-[46px] items-center self-start rounded-full bg-peach-soft px-[22px] font-bold text-plum hover:bg-[#f9c2a4]`}>
              Request a bulk quote
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5" aria-hidden="true">
            <div className="placeholder-stripes-dark aspect-[3/4] rounded-[14px]" />
            <div className="placeholder-stripes-dark mt-5 aspect-[3/4] rounded-[14px]" />
            <div className="placeholder-stripes-dark aspect-[3/4] rounded-[14px]" />
          </div>
        </div>
      </section>

      {/* 8. Why Mom's Era */}
      <section aria-labelledby="why" className={`${site.container} pb-14 pt-12`}>
        <h2 id="why" className={`${site.h2} mb-[18px]`}>
          {home.whyTitle}
        </h2>
        <ol className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {whys.map((w, i) => (
            <li key={w.title} className="flex flex-col gap-1.5 pr-[18px] pt-[18px]">
              <span className="font-serif text-[22px] tabular-nums text-ember" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <strong className="text-plum">{w.title}</strong>
              {w.text && <span className="text-sm text-muted-dark [text-wrap:pretty]">{w.text}</span>}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
