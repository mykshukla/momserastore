import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { site } from "../_ui/styles";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";

export const instant = false;
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return pageMeta({ title: "Shop by price", description: "Browse Mom's Era Store products by price range, from small everyday items to bigger gifts.", path: "/shop-by-price" });
}

/** SRS 3.3: ranges come from the database; the last one usually has no upper limit. */
export default async function ShopByPricePage() {
  await connection(); // read the database on each request, never at build time
  const ranges = await data.priceRanges();
  return (
    <div className={`${site.container} pb-14 pt-6`}>
      <nav aria-label="Breadcrumb" className="mb-1.5 text-[13px] text-muted">
        <Link href="/" className={site.link}>
          Home
        </Link>{" "}
        / Shop by price
      </nav>
      <h1 className={`${site.h1} mb-5`}>Shop by price</h1>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
        {ranges.map((r) => (
          <li key={r.id}>
            <Link href={`/products?price=${r.id}`} className={`${site.focus} flex h-full flex-col gap-0.5 rounded-2xl border border-line bg-white p-[18px] hover:border-grape hover:bg-[#fdf9fe]`}>
              {r.tagline && <span className={site.overline}>{r.tagline}</span>}
              <span className="font-serif text-[28px] tabular-nums text-grape">{r.label}</span>
              <span className="text-[13px] tabular-nums text-muted">
                {r.productCount} product{r.productCount === 1 ? "" : "s"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
