"use client";

import Link from "next/link";
import { useState } from "react";
import { enquiryList, useEnquiryList } from "./enquiry-list-store";
import { site } from "./styles";

/** Header link with the number of products in the Enquiry List. */
export function EnquiryListLink() {
  const items = useEnquiryList();
  const n = items?.length ?? 0;
  return (
    <Link href="/enquiry-list" className={site.navLink}>
      Enquiry List{n > 0 && <span className="ml-1 rounded-full bg-brand-deep-purple px-2 py-0.5 text-xs text-white">{n}</span>}
      {n > 0 && <span className="sr-only"> ({n} products)</span>}
    </Link>
  );
}

/** Product card action: adds the minimum quantity, or sends the visitor to choose an option first. */
export function CardEnquire({ productId, slug, name, minimumQuantity, hasVariants }: { productId: number; slug: string; name: string; minimumQuantity: number; hasVariants: boolean }) {
  const [added, setAdded] = useState(false);
  if (hasVariants) {
    return (
      <Link href={`/products/${slug}`} aria-label={`Choose options for ${name}`} className={`${site.link} font-medium`}>
        Choose options
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Enquire about ${name}`}
      className={`${site.focus} text-left font-medium text-brand-purple hover:underline`}
      onClick={() => {
        enquiryList.put({ productId, variantId: null, quantity: minimumQuantity });
        setAdded(true);
      }}
    >
      {added ? "Added to Enquiry List ✓" : "Enquire"}
    </button>
  );
}

type Variant = { id: number; label: string };

/** Product page: choose an option and quantity, then add to the Enquiry List (SRS 4.1, D-011). */
export function AddToEnquiryList({ productId, minimumQuantity, variants }: { productId: number; minimumQuantity: number; variants: Variant[] }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const quantity = Number(fd.get("quantity"));
        const variantId = variants.length ? Number(fd.get("variantId")) || null : null;
        if (variants.length && !variantId) return setMessage("Please choose an option.");
        if (!Number.isInteger(quantity) || quantity < minimumQuantity) return setMessage(`The minimum quantity is ${minimumQuantity}.`);
        enquiryList.put({ productId, variantId, quantity });
        setMessage("added");
      }}
    >
      <div className="flex flex-wrap gap-3">
        {variants.length > 0 && (
          <div className="min-w-40">
            <label htmlFor="variantId" className={site.label}>
              Option
            </label>
            <select id="variantId" name="variantId" required defaultValue="" className={site.input}>
              <option value="" disabled>
                Choose
              </option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="w-28">
          <label htmlFor="quantity" className={site.label}>
            Quantity
          </label>
          <input id="quantity" name="quantity" type="number" min={minimumQuantity} step={1} defaultValue={minimumQuantity} required className={site.input} />
        </div>
      </div>
      <button type="submit" className={site.button}>
        Add to Enquiry List
      </button>
      <p aria-live="polite" className="text-sm">
        {message === "added" ? (
          <span className="text-green-800">
            Added to your Enquiry List.{" "}
            <Link href="/enquiry-list" className={site.link}>
              View Enquiry List
            </Link>
          </span>
        ) : (
          message && <span className="text-red-800">{message}</span>
        )}
      </p>
    </form>
  );
}
