import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToEnquiryList } from "../../_ui/enquiry-buttons";
import { site } from "../../_ui/styles";
import { db } from "@/db";
import { AVAILABILITY_LABEL, rupees, showMrp } from "@/modules/catalogue/format";
import { getPublicProduct } from "@/modules/catalogue/public";
import { getEnquiryRules } from "@/modules/settings/enquiry-rules";

export const instant = false;

/** SRS 3.5 product details, with "Add to Enquiry List" (SRS 4.1). */
export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const p = await getPublicProduct(db, { slug: (await params).slug });
  if (!p) notFound();
  const blocked = (await getEnquiryRules(db)).blockedAvailability.includes(p.availabilityStatus);
  const [main, ...more] = p.images;
  const crumbs = [...(p.category.parent ? [p.category.parent] : []), p.category];

  return (
    <article className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex flex-wrap gap-1 text-neutral-700">
          <li>
            <Link href="/products" className={site.link}>
              All products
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
        </ol>
      </nav>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-brand-blush">
            {main && <Image src={`/media/${main.path}`} alt={main.alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />}
          </div>
          {more.length > 0 && (
            <ul className="grid grid-cols-4 gap-2">
              {more.map((img) => (
                <li key={img.path} className="relative aspect-square overflow-hidden rounded-lg bg-brand-blush">
                  <Image src={`/media/${img.path}`} alt={img.alt} fill sizes="25vw" className="object-cover" />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <h1 className={site.h1}>{p.name}</h1>
          <p className="text-2xl">
            <span className="font-semibold text-brand-deep-purple">{rupees(p.sellingPrice)}</span>
            {showMrp(p.mrp, p.sellingPrice) && (
              <span className="ml-2 text-base text-neutral-500">
                MRP <span className="line-through">{rupees(p.mrp)}</span>
              </span>
            )}
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-neutral-600">Minimum quantity</dt>
            <dd className="font-medium">{p.minimumQuantity}</dd>
            <dt className="text-neutral-600">Availability</dt>
            <dd className={`font-medium ${p.availabilityStatus === "out_of_stock" ? "text-red-800" : "text-green-800"}`}>
              {AVAILABILITY_LABEL[p.availabilityStatus]}
            </dd>
            {p.sku && (
              <>
                <dt className="text-neutral-600">SKU</dt>
                <dd>{p.sku}</dd>
              </>
            )}
          </dl>
          {p.variants.length > 0 && (
            <section aria-labelledby="options">
              <h2 id="options" className={site.h2}>
                Options
              </h2>
              <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                {p.variants.map((v) => (
                  <li key={v.id} className="rounded-full border border-neutral-300 px-3 py-1">
                    {v.name}: {v.value}
                    {v.additionalPrice && <span className="text-neutral-600"> (+{rupees(v.additionalPrice)})</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {blocked ? (
            <p className="text-sm text-red-800">This product can&apos;t be added to an enquiry right now.</p>
          ) : (
            <AddToEnquiryList
              productId={p.id}
              minimumQuantity={p.minimumQuantity}
              variants={p.variants.map((v) => ({ id: v.id, label: `${v.name}: ${v.value}${v.additionalPrice ? ` (+${rupees(v.additionalPrice)})` : ""}` }))}
            />
          )}
          {p.description && <div className="max-w-prose whitespace-pre-line text-neutral-800">{p.description}</div>}
          <p className="text-xs text-neutral-600">Prices are indicative. The store confirms price, quantity and delivery with you directly.</p>
        </div>
      </div>
    </article>
  );
}
