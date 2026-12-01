import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import * as data from "../../_data";
import { AddToEnquiryList } from "../../_ui/enquiry-buttons";
import { Gallery } from "../../_ui/gallery";
import { pageMeta } from "../../_ui/meta";
import { site } from "../../_ui/styles";
import { AVAILABILITY_LABEL, rupees, showMrp } from "@/modules/catalogue/format";
import { toPaise } from "@/modules/catalogue/input";
import { excerpt, jsonLdScript, productJsonLd } from "@/modules/seo/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const slug = (await params).slug;
  const p = await data.productBySlug(slug);
  if (!p) return { title: "Not found", robots: { index: false } };
  return pageMeta({
    title: p.name,
    description: excerpt(p.description) ?? `${p.name}: ${rupees(p.sellingPrice)}, minimum quantity ${p.minimumQuantity}. Enquire at Mom's Era Store.`,
    path: `/products/${slug}`,
    image: p.images[0] && { url: `/media/${p.images[0].path}`, alt: p.images[0].alt },
  });
}

const DOT = { available: "#1f7a4d", enquire: "#8a3d12", out_of_stock: "#a3261f" } as const;

/** "Label: value" lines from the product's details table. Lines without a colon are skipped. */
const specRows = (text: string | null) =>
  (text ?? "")
    .split("\n")
    .filter((l) => l.includes(":"))
    .map((l) => ({ k: l.slice(0, l.indexOf(":")).trim(), v: l.slice(l.indexOf(":") + 1).trim() }))
    .filter((r) => r.k && r.v);

/** SRS 3.5 product details, with "Add to Enquiry List" (SRS 4.1), laid out as in the design (D-020). */
export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const p = await data.productBySlug((await params).slug);
  if (!p) notFound();
  const [blockedList, business] = await Promise.all([data.blockedAvailability(), data.business()]);
  const blocked = blockedList.includes(p.availabilityStatus);
  const crumbs = [...(p.category.parent ? [p.category.parent] : []), p.category];
  const mrp = showMrp(p.mrp, p.sellingPrice) ? p.mrp : null;
  const off = mrp && `${Math.round(((toPaise(mrp) - toPaise(p.sellingPrice)) * 100) / toPaise(mrp))}% off`;
  const specs = [...specRows(p.specifications), { k: "Minimum qty", v: String(p.minimumQuantity) }];

  return (
    <article className="mx-auto max-w-[1180px] px-5 pb-14 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(productJsonLd(p)) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-muted">
        <ol className="flex flex-wrap gap-1">
          <li>
            <Link href="/" className={site.link}>
              Home
            </Link>
          </li>
          {crumbs.map((c) => (
            <li key={c.id}>
              <span aria-hidden="true">/ </span>
              <Link href={`/category/${c.slug}`} className={site.link}>
                {c.name}
              </Link>
            </li>
          ))}
          <li aria-current="page">
            <span aria-hidden="true">/ </span>
            {p.name}
          </li>
        </ol>
      </nav>

      <div className="grid items-start gap-10 md:grid-cols-2">
        <Gallery images={p.images} />

        <div className="flex max-w-[520px] flex-col gap-[18px]">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-muted">
              {p.category.name}
              {p.sku && <span className="text-xs font-normal tabular-nums text-faint">· {p.sku}</span>}
            </p>
            <h1 className={`${site.h1} mb-2.5 mt-1.5`}>{p.name}</h1>
            <p className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
              <span className="text-[30px] font-bold text-plum">{rupees(p.sellingPrice)}</span>
              {mrp && (
                <>
                  <span className="text-faint">
                    MRP <span className="line-through">{rupees(mrp)}</span>
                  </span>
                  <span className="rounded-[10px] bg-peach-soft px-2 py-0.5 text-[13px] font-bold text-peach-ink">{off}</span>
                </>
              )}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2.5 text-[13.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: DOT[p.availabilityStatus] }}>
                <span className="size-2 rounded-full" style={{ background: DOT[p.availabilityStatus] }} aria-hidden="true" />
                {AVAILABILITY_LABEL[p.availabilityStatus]}
              </span>
              <span className="tabular-nums text-muted-dark">· {p.minimumQuantity > 1 ? `Minimum ${p.minimumQuantity}` : "Sold individually"}</span>
            </p>
          </div>

          {blocked ? (
            <p className={`${site.note} text-error`}>This product can&apos;t be added to an enquiry right now.</p>
          ) : (
            <AddToEnquiryList
              productId={p.id}
              name={p.name}
              sellingPrice={p.sellingPrice}
              minimumQuantity={p.minimumQuantity}
              variants={p.variants}
              whatsapp={business.whatsapp}
            />
          )}
          <p className={site.note}>
            Adding to the Enquiry List doesn&apos;t reserve stock or take payment. We confirm final price, delivery and payment with you on WhatsApp or phone.
          </p>

          {p.description && <div className="whitespace-pre-line text-[15px] text-ink">{p.description}</div>}

          <dl className="border-t border-line">
            {specs.map((s) => (
              <div key={s.k} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-sm">
                <dt className="text-muted">{s.k}</dt>
                <dd>{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </article>
  );
}
