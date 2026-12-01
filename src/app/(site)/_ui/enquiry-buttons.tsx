"use client";

import Link from "next/link";
import { useState } from "react";
import { enquiryList, useEnquiryList } from "./enquiry-list-store";
import { site } from "./styles";
import { rupees } from "@/modules/catalogue/format";
import { fromPaise, toPaise } from "@/modules/catalogue/input";
import { parseIndianMobile } from "@/modules/enquiries/mobile";

/** Header button with the number of products in the Enquiry List. */
export function EnquiryListLink() {
  const items = useEnquiryList();
  const n = items?.length ?? 0;
  return (
    <Link
      href="/enquiry-list"
      className={`${site.focus} flex h-10 flex-none items-center gap-2 whitespace-nowrap rounded-full border border-grape bg-white px-3.5 font-semibold text-grape hover:bg-lilac`}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M8 6h12M8 12h12M8 18h12" />
        <circle cx="4" cy="6" r="1" />
        <circle cx="4" cy="12" r="1" />
        <circle cx="4" cy="18" r="1" />
      </svg>
      {/* on phones the label is read out but not shown, so the header fits on one row */}
      <span className="sr-only sm:not-sr-only">Enquiry List</span>
      <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-grape px-1.5 text-xs tabular-nums text-white" aria-hidden={n === 0}>
        {n}
      </span>
      {n > 0 && <span className="sr-only"> ({n} products)</span>}
    </Link>
  );
}

const cardButton = `${site.buttonSm} w-full`;

/** Product card action: adds the minimum quantity, or sends the visitor to choose an option first. */
export function CardEnquire({
  productId,
  slug,
  name,
  minimumQuantity,
  hasVariants,
  blocked,
}: {
  productId: number;
  slug: string;
  name: string;
  minimumQuantity: number;
  hasVariants: boolean;
  blocked: boolean;
}) {
  const items = useEnquiryList();
  const inList = items?.some((i) => i.productId === productId) ?? false;
  if (blocked) {
    return (
      <button type="button" disabled className={`${cardButton} border-line bg-soft text-muted`}>
        Out of stock
      </button>
    );
  }
  if (inList) {
    return (
      <Link href="/enquiry-list" aria-label={`In your list ✓: ${name}`} className={`${cardButton} border-grape bg-lilac text-grape`}>
        In your list ✓
      </Link>
    );
  }
  if (hasVariants) {
    return (
      <Link href={`/products/${slug}`} aria-label={`Choose options: ${name}`} className={`${cardButton} border-grape bg-white text-grape hover:bg-lilac`}>
        Choose options
      </Link>
    );
  }
  const label = minimumQuantity > 1 ? `Add ${minimumQuantity} to list` : "Add to Enquiry List";
  return (
    <button
      type="button"
      aria-label={`${label}: ${name}`}
      className={`${cardButton} border-grape bg-white text-grape hover:bg-lilac`}
      onClick={() => enquiryList.put({ productId, variantId: null, quantity: minimumQuantity })}
    >
      {label}
    </button>
  );
}

type Variant = { id: number; name: string; value: string; additionalPrice: string | null };

/** Product page: choose an option and quantity, then add to the Enquiry List (SRS 4.1, D-011). */
export function AddToEnquiryList({
  productId,
  name,
  sellingPrice,
  minimumQuantity,
  variants,
  whatsapp,
}: {
  productId: number;
  name: string;
  sellingPrice: string;
  minimumQuantity: number;
  variants: Variant[];
  whatsapp: string | null;
}) {
  const [variantId, setVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(String(minimumQuantity));
  const [message, setMessage] = useState<string | null>(null);
  const qty = Number(quantity);
  const qtyOk = Number.isInteger(qty) && qty >= minimumQuantity;
  const variant = variants.find((v) => v.id === variantId) ?? null;
  // Display only, in whole paise; the server prices the enquiry again (CLAUDE.md rules 4 and 5).
  const unit = toPaise(sellingPrice) + (variant?.additionalPrice ? toPaise(variant.additionalPrice) : 0);
  const lineTotal = qtyOk ? rupees(fromPaise(unit * qty)) : null;
  const optionLabel = variants[0]?.name ?? "Option";
  const step = (d: number) => setQuantity(String(Math.max(minimumQuantity, (Number.isInteger(qty) ? qty : minimumQuantity) + d)));
  const waTo = whatsapp ? parseIndianMobile(whatsapp) : null;
  const waText = `Hello, I'd like to ask about ${name}${variant ? ` (${variant.name}: ${variant.value})` : ""}, quantity ${qtyOk ? qty : minimumQuantity}.`;

  return (
    <form
      className="flex flex-col gap-[18px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (variants.length && !variantId) return setMessage("Please choose an option.");
        if (!qtyOk) return setMessage(`The minimum quantity is ${minimumQuantity}.`);
        enquiryList.put({ productId, variantId, quantity: qty });
        setMessage("added");
      }}
    >
      {variants.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[13px] font-bold">
            {optionLabel}: <span className="font-medium text-muted-dark">{variant ? variant.value : "choose one"}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label
                key={v.id}
                className="flex h-10 cursor-pointer items-center rounded-full border-[1.5px] border-line px-4 font-semibold text-ink has-[:checked]:border-grape has-[:checked]:bg-lilac has-[:checked]:text-grape has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-grape"
              >
                <input
                  type="radio"
                  name="variantId"
                  value={v.id}
                  checked={variantId === v.id}
                  onChange={() => {
                    setVariantId(v.id);
                    setMessage(null);
                  }}
                  className="sr-only"
                />
                {v.name === optionLabel ? v.value : `${v.name}: ${v.value}`}
                {v.additionalPrice && <span className="ml-1 font-normal text-muted">(+{rupees(v.additionalPrice)})</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="quantity" className="mb-2 block text-[13px] font-bold">
          Quantity
        </label>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-11 items-center rounded-full border border-line">
            <button type="button" aria-label="Decrease quantity" disabled={!qtyOk || qty <= minimumQuantity} onClick={() => step(-1)} className={`${site.focus} size-11 rounded-full text-lg disabled:opacity-35`}>
              −
            </button>
            <input
              id="quantity"
              name="quantity"
              inputMode="numeric"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value.replace(/\D/g, ""));
                setMessage(null);
              }}
              className={`${site.focus} w-14 bg-transparent text-center font-bold tabular-nums`}
            />
            <button type="button" aria-label="Increase quantity" onClick={() => step(1)} className={`${site.focus} size-11 rounded-full text-lg`}>
              +
            </button>
          </div>
          {lineTotal && (
            <span className="text-sm tabular-nums text-muted-dark">
              = <strong className="text-plum">{lineTotal}</strong> indicative
            </span>
          )}
        </div>
        {!qtyOk && quantity !== "" && <p className={`${site.error} mt-1.5`}>The minimum quantity is {minimumQuantity}.</p>}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button type="submit" className={`${site.button} h-[50px] min-w-[200px] flex-1`}>
          Add to Enquiry List
        </button>
        {waTo && (
          <a
            href={`https://wa.me/${waTo.slice(1)}?text=${encodeURIComponent(waText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${site.buttonWhatsApp} h-[50px]`}
          >
            <WhatsAppIcon />
            WhatsApp
          </a>
        )}
      </div>
      <div aria-live="polite">
        {message === "added" ? (
          <div className="flex items-center gap-2.5 rounded-[14px] bg-lilac px-3.5 py-3 text-sm text-plum">
            <span>Added to your Enquiry List.</span>
            <Link href="/enquiry-list" className={`${site.more} ml-auto`}>
              View Enquiry List →
            </Link>
          </div>
        ) : (
          message && <p className={site.error}>{message}</p>
        )}
      </div>
    </form>
  );
}

export function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1L4 20Z" />
    </svg>
  );
}
