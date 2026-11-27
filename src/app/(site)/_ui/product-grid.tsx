import Image from "next/image";
import Link from "next/link";
import { CardEnquire } from "./enquiry-buttons";
import { site } from "./styles";
import { AVAILABILITY_LABEL, rupees, showMrp } from "@/modules/catalogue/format";
import type { Availability } from "@/modules/catalogue/products";
import type { listPublicProducts } from "@/modules/catalogue/public";

type Result = Awaited<ReturnType<typeof listPublicProducts>>;

/** SRS 3.4 product cards, with paging. `query` is the current filters, kept on the page links. */
export function ProductGrid({ result, query, blocked }: { result: Result; query: Record<string, string>; blocked: Availability[] }) {
  const { rows, total, page, pageSize } = result;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => `?${new URLSearchParams({ ...query, page: String(p) })}`;

  if (rows.length === 0) return <p className="py-8 text-neutral-700">No products match. Try fewer filters.</p>;
  return (
    <div>
      <p className="text-sm text-neutral-700">
        {total} product{total === 1 ? "" : "s"}
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((p) => (
          <li key={p.id} className={`${site.card} flex flex-col overflow-hidden`}>
            <div className="relative aspect-square bg-brand-blush">
              {p.image && (
                <Image
                  src={`/media/${p.image.path}`}
                  alt={p.image.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover"
                />
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1 p-3 text-sm">
              <h3 className="font-medium text-neutral-900">{p.name}</h3>
              <p>
                <span className="font-semibold text-brand-deep-purple">{rupees(p.sellingPrice)}</span>
                {showMrp(p.mrp, p.sellingPrice) && (
                  <>
                    {" "}
                    <span className="text-neutral-500 line-through">
                      <span className="sr-only">MRP </span>
                      {rupees(p.mrp)}
                    </span>
                  </>
                )}
              </p>
              <p className="text-neutral-700">Minimum quantity: {p.minimumQuantity}</p>
              <p className={p.availabilityStatus === "out_of_stock" ? "text-red-800" : "text-green-800"}>{AVAILABILITY_LABEL[p.availabilityStatus]}</p>
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2">
                <Link href={`/products/${p.slug}`} aria-label={`View details of ${p.name}`} className={`${site.link} font-medium`}>
                  View details
                </Link>
                {!blocked.includes(p.availabilityStatus) && (
                  <CardEnquire productId={p.id} slug={p.slug} name={p.name} minimumQuantity={p.minimumQuantity} hasVariants={p.hasVariants} />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link href={href(page - 1)} className={site.link}>
              ← Previous
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={href(page + 1)} className={site.link}>
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
