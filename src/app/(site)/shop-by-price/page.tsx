import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { site } from "../_ui/styles";
import { db } from "@/db";
import { listPublicPriceRanges } from "@/modules/catalogue/public";

export const instant = false;
export const metadata: Metadata = { title: "Shop by price | Mom's Era Store" };

/** SRS 3.3: ranges come from the database; the last one usually has no upper limit. */
export default async function ShopByPricePage() {
  await connection(); // read the database on each request, never at build time
  const ranges = await listPublicPriceRanges(db);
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
