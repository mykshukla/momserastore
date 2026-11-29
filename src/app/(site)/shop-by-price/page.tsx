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
    <div className="space-y-5">
      <h1 className={site.h1}>Shop by price</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {ranges.map((r) => (
          <li key={r.id}>
            <Link
              href={`/products?price=${r.id}`}
              className={`${site.card} ${site.focus} block p-5 text-center text-lg font-semibold text-brand-deep-purple hover:border-brand-purple`}
            >
              {r.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
