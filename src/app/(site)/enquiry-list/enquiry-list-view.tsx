"use client";

import Image from "next/image";
import Link from "next/link";
import { enquiryList, useEnquiryList, type ListItem } from "../_ui/enquiry-list-store";
import { site } from "../_ui/styles";
import { whatsappLink } from "@/modules/enquiries/whatsapp";
import { useEnquiryCheck } from "../_ui/use-enquiry-check";

const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Display only (the stored value stays an exact string): ₹1,499 or ₹175.50. */
const rupees = (amount: string) => `₹${(/\.(?!0+$)\d+$/.test(amount) ? paise : whole).format(Number(amount))}`;

const keyOf = (i: { productId: number; variantId: number | null | undefined }) => `${i.productId}:${i.variantId ?? ""}`;

export function EnquiryListView({ storeWhatsapp }: { storeWhatsapp: string | null }) {
  const items = useEnquiryList();
  const check = useEnquiryCheck(items);

  if (items === null) return <p className="text-neutral-700">Loading your Enquiry List…</p>;
  if (items.length === 0) {
    return (
      <p className="text-neutral-700">
        Your Enquiry List is empty.{" "}
        <Link href="/products" className={site.link}>
          Browse products
        </Link>
      </p>
    );
  }
  if (!check) return <p className="text-neutral-700">Checking current prices…</p>;

  const lines = new Map(check.lines.map((l) => [keyOf(l), l]));
  const errorsFor = (i: ListItem) => check.errors.filter((e) => e.productId === i.productId && (e.variantId ?? null) === i.variantId);
  const listErrors = check.errors.filter((e) => e.productId === undefined);

  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {items.map((item) => {
          const line = lines.get(keyOf(item));
          const errors = errorsFor(item);
          const qtyId = `qty-${keyOf(item)}`;
          return (
            <li key={keyOf(item)} className={`${site.card} flex gap-3 p-3`}>
              <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-brand-blush">
                {line?.image && <Image src={`/media/${line.image.path}`} alt={line.image.alt} fill sizes="80px" className="object-cover" />}
              </div>
              <div className="flex-1 space-y-1 text-sm">
                {line ? (
                  <>
                    <h2 className="font-medium text-neutral-900">
                      <Link href={`/products/${line.slug}`} className={site.link}>
                        {line.name}
                      </Link>
                      {line.variantLabel && <span className="block text-neutral-600">{line.variantLabel}</span>}
                    </h2>
                    <p>
                      Indicative price {rupees(line.unitPrice)} · Minimum quantity {line.minimumQuantity}
                    </p>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-24">
                        <label htmlFor={qtyId} className={site.label}>
                          Quantity
                        </label>
                        <input
                          id={qtyId}
                          type="number"
                          min={1}
                          step={1}
                          defaultValue={item.quantity}
                          className={site.input}
                          onChange={(e) => {
                            const q = Number(e.target.value);
                            if (Number.isInteger(q) && q >= 1) enquiryList.setQuantity(item.productId, item.variantId, q);
                          }}
                        />
                      </div>
                      <p className="pb-2">
                        Line value <strong>{rupees(line.lineTotal)}</strong>
                      </p>
                    </div>
                  </>
                ) : (
                  <h2 className="font-medium text-neutral-700">Product no longer available</h2>
                )}
                {errors.map((e) => (
                  <p key={e.code} role="alert" className="text-red-800">
                    {e.message}
                  </p>
                ))}
                <button
                  type="button"
                  className={`${site.focus} text-red-800 underline`}
                  onClick={() => enquiryList.remove(item.productId, item.variantId)}
                >
                  Remove{line ? <span className="sr-only"> {line.name}</span> : null}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="summary" className={`${site.card} space-y-2 p-4`}>
        <h2 id="summary" className={site.h2}>
          Combined indicative value: <span data-testid="indicative-total">{rupees(check.total)}</span>
        </h2>
        {check.rules.movEnabled && (
          <p className="text-sm text-neutral-700">The minimum value for an enquiry is {rupees(check.rules.movAmount)}.</p>
        )}
        {listErrors.map((e) => (
          <p key={e.code} role="alert" className="text-sm text-red-800">
            {e.message}
          </p>
        ))}
        {check.ok && (
          <>
            <p className="text-sm font-medium text-green-800">Your Enquiry List meets the store&apos;s rules.</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/enquiry" className={site.button}>
                Continue to send enquiry
              </Link>
              <WhatsAppButton href={whatsappLink(storeWhatsapp, check)} />
            </div>
          </>
        )}
        <p className="text-xs text-neutral-600">
          This is an enquiry, not an order or payment. Values are indicative and exclude delivery. The store will confirm
          availability, final price and delivery with you.
        </p>
      </section>
    </div>
  );
}

/** Opens WhatsApp with the list prefilled. It saves nothing and confirms nothing (CLAUDE.md rule 11). */
export function WhatsAppButton({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${site.focus} inline-flex items-center rounded-md border border-green-700 px-4 py-2 text-sm font-medium text-green-800 hover:bg-green-50`}>
      Ask on WhatsApp instead
    </a>
  );
}
