import Image from "next/image";
import Link from "next/link";
import { CardEnquire } from "./enquiry-buttons";
import { site } from "./styles";
import { rupees, showMrp } from "@/modules/catalogue/format";
import { toPaise } from "@/modules/catalogue/input";
import type { Availability } from "@/modules/catalogue/products";
import type { listPublicProducts } from "@/modules/catalogue/public";

type Result = Awaited<ReturnType<typeof listPublicProducts>>;
type Row = Result["rows"][number];

/** "25% off" when the MRP is above the price (whole percent, display only). */
const percentOff = (mrp: string, price: string) => `${Math.round(((toPaise(mrp) - toPaise(price)) * 100) / toPaise(mrp))}% off`;

/** SRS 3.4 product card, as in the owner's design reference (D-020). */
export function ProductCard({ p, blocked }: { p: Row; blocked: Availability[] }) {
  const isBlocked = blocked.includes(p.availabilityStatus);
  const mrp = showMrp(p.mrp, p.sellingPrice) ? p.mrp : null;
  const badge = mrp ? { text: percentOff(mrp, p.sellingPrice), cls: "bg-peach-soft text-peach-ink" } : p.isNew ? { text: "New", cls: "bg-grape text-white" } : null;
  return (
    <li className="flex flex-col gap-2">
      {/* The picture repeats the name link below, so screen readers and the keyboard skip it. */}
      <Link href={`/products/${p.slug}`} aria-hidden="true" tabIndex={-1} className={`relative block aspect-square overflow-hidden rounded-2xl bg-rose ${isBlocked ? "opacity-60" : ""}`}>
        {p.image ? (
          <Image src={`/media/${p.image.path}`} alt={p.image.alt} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" className="object-cover" />
        ) : (
          <span className="placeholder-stripes absolute inset-0" />
        )}
        {badge && <span className={`absolute left-2.5 top-2.5 rounded-[10px] px-2.5 py-[3px] text-[11.5px] font-bold ${badge.cls}`}>{badge.text}</span>}
        <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-white/90 px-2 py-0.5 text-[11px] text-[#7a4a63]">{p.categoryName}</span>
      </Link>
      <h3 className="font-semibold leading-[1.3] text-ink">
        <Link href={`/products/${p.slug}`} className={`${site.focus} hover:text-grape`}>
          {p.name}
        </Link>
      </h3>
      <p className="flex flex-wrap items-baseline gap-2 tabular-nums">
        <span className="text-base font-bold text-plum">{rupees(p.sellingPrice)}</span>
        {mrp && (
          <span className="text-[13px] text-faint line-through">
            <span className="sr-only">MRP </span>
            {rupees(mrp)}
          </span>
        )}
        {p.minimumQuantity > 1 && <span className="text-[12.5px] text-muted">· min {p.minimumQuantity}</span>}
        {p.availabilityStatus === "enquire" && <span className="text-[12.5px] text-muted">· Enquire for availability</span>}
      </p>
      <div className="mt-auto">
        <CardEnquire productId={p.id} slug={p.slug} name={p.name} minimumQuantity={p.minimumQuantity} hasVariants={p.hasVariants} blocked={isBlocked} />
      </div>
    </li>
  );
}

/** A row of cards, e.g. Featured on the home page. */
export function ProductRow({ rows, blocked, wide }: { rows: Row[]; blocked: Availability[]; wide?: boolean }) {
  return (
    <ul aria-label="Products" className={`grid grid-cols-2 gap-x-[18px] gap-y-6 ${wide ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
      {rows.map((p) => (
        <ProductCard key={p.id} p={p} blocked={blocked} />
      ))}
    </ul>
  );
}

/** SRS 3.4 product cards, with numbered pages. `query` is the current filters, kept on the page links. */
export function ProductGrid({ result, query, blocked }: { result: Result; query: Record<string, string>; blocked: Availability[] }) {
  const { rows, total, page, pageSize } = result;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => `?${new URLSearchParams({ ...query, page: String(p) })}`;
  const pager = `${site.focus} flex h-9 items-center justify-center rounded-full border border-line bg-white tabular-nums`;

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#e2cfdc] px-5 py-10 text-center">
        <p className="font-serif text-2xl text-plum">No products match these filters</p>
        <p className="mb-3 mt-1.5 text-muted">Try another price range, or ask us on WhatsApp: we may have it in store.</p>
        <Link href="?" className={site.buttonOutline}>
          Clear filters
        </Link>
      </div>
    );
  }
  return (
    <div>
      <ProductRow rows={rows} blocked={blocked} />
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-7 flex flex-wrap items-center justify-center gap-1.5 text-sm">
          {page > 1 && (
            <Link href={href(page - 1)} className={`${pager} px-3`}>
              ← Prev
            </Link>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2) // first, last and nearby pages
            .map((n) => (
            <Link
              key={n}
              href={href(n)}
              aria-current={n === page ? "page" : undefined}
              aria-label={`Page ${n}`}
              className={`${pager} w-9 font-bold ${n === page ? "border-grape bg-grape text-white" : "text-ink"}`}
            >
              {n}
            </Link>
          ))}
          {page < pages && (
            <Link href={href(page + 1)} className={`${pager} px-3`}>
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
