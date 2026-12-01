"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { WhatsAppIcon } from "../_ui/enquiry-buttons";
import { enquiryList, useEnquiryList, type ListItem } from "../_ui/enquiry-list-store";
import { Field, Honeypot, MobileInput, OffersTick, postForm, Received, type ApiError } from "../_ui/form-bits";
import { site } from "../_ui/styles";
import { useEnquiryCheck } from "../_ui/use-enquiry-check";
import { rupees } from "@/modules/catalogue/format";
import { parseIndianMobile } from "@/modules/enquiries/mobile";
import type { EnquiryCheck } from "@/modules/enquiries/validate";
import { whatsappLink } from "@/modules/enquiries/whatsapp";

const keyOf = (i: { productId: number; variantId: number | null | undefined }) => `${i.productId}:${i.variantId ?? ""}`;
/** +919876543210 -> +91 98765 43210 */
const showMobile = (typed: string) => {
  const m = parseIndianMobile(typed);
  return m ? `+91 ${m.slice(3, 8)} ${m.slice(8)}` : typed;
};

/**
 * SRS 4.1–4.3: the Enquiry List and the enquiry form on one page, as in the owner's design (D-020).
 * Prices shown are always the server's; the server checks everything again when the form is sent.
 */
export function EnquiryListView({ storeWhatsapp }: { storeWhatsapp: string | null }) {
  const items = useEnquiryList();
  const check = useEnquiryCheck(items);
  const [sent, setSent] = useState<{ enquiryNumber: string; check: EnquiryCheck; mobile: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  if (sent) {
    return (
      <Received
        title="Enquiry sent"
        body="Thank you. We'll message you on WhatsApp to confirm the final price, delivery and payment."
        enquiryNumber={sent.enquiryNumber}
        mobile={showMobile(sent.mobile)}
        value={{ label: "Indicative value", text: rupees(sent.check.total) }}
        items={sent.check.lines.map((l) => ({ name: l.name, meta: `${l.variantLabel ? `${l.variantLabel} · ` : ""}${l.quantity} × ${rupees(l.unitPrice)}` }))}
        whatsappHref={whatsappLink(storeWhatsapp, { ...sent.check, enquiryNumber: sent.enquiryNumber })}
      />
    );
  }

  const intro = (
    <>
      <h1 className={`${site.h1} mb-1`}>Your Enquiry List</h1>
      <p className="mb-[22px] text-muted-dark">No login, no payment. Send it to us and we&apos;ll reply on WhatsApp with the final price and delivery.</p>
    </>
  );
  const wrap = "mx-auto max-w-[1180px] px-5 pb-14 pt-6";

  if (items === null) return <div className={wrap}>{intro}<p className="text-muted">Loading your Enquiry List…</p></div>;
  if (items.length === 0) {
    return (
      <div className={wrap}>
        {intro}
        <div className="rounded-[20px] border border-dashed border-[#e2cfdc] px-5 py-12 text-center">
          <p className="font-serif text-[26px] text-plum">Your list is empty</p>
          <p className="mb-3.5 mt-1.5 text-muted">Add products from the catalogue, then send one enquiry for all of them.</p>
          <Link href="/products" className={site.button}>
            Browse products
          </Link>
        </div>
      </div>
    );
  }
  if (!check) return <div className={wrap}>{intro}<p className="text-muted">Checking current prices…</p></div>;

  const lines = new Map(check.lines.map((l) => [keyOf(l), l]));
  const errorsFor = (i: ListItem) => check.errors.filter((e) => e.productId === i.productId && (e.variantId ?? null) === i.variantId);
  const listErrors = check.errors.filter((e) => e.productId === undefined);
  const lineProblems = check.errors.length - listErrors.length;
  const units = check.lines.length;

  return (
    <div className={wrap}>
      {intro}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="min-w-0">
          <ul>
            {items.map((item) => {
              const line = lines.get(keyOf(item));
              const errors = errorsFor(item);
              const qtyId = `qty-${keyOf(item)}`;
              const setQty = (q: number) => Number.isInteger(q) && q >= 1 && enquiryList.setQuantity(item.productId, item.variantId, q);
              return (
                <li key={keyOf(item)} className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-start gap-4 border-b border-line py-4">
                  <div className="relative aspect-square overflow-hidden rounded-xl bg-rose">
                    {line?.image ? <Image src={`/media/${line.image.path}`} alt={line.image.alt} fill sizes="84px" className="object-cover" /> : <span className="placeholder-stripes absolute inset-0" />}
                  </div>
                  <div className="min-w-0">
                    {line ? (
                      <>
                        <h2 className="font-bold text-ink">
                          <Link href={`/products/${line.slug}`} className={`${site.focus} hover:text-grape`}>
                            {line.name}
                          </Link>
                        </h2>
                        <p className="mb-2.5 mt-0.5 text-[13px] tabular-nums text-muted">
                          {line.variantLabel && `${line.variantLabel} · `}Indicative price {rupees(line.unitPrice)} each
                          {line.minimumQuantity > 1 && ` · min ${line.minimumQuantity}`}
                        </p>
                      </>
                    ) : (
                      <h2 className="mb-2.5 font-bold text-muted">Product no longer available</h2>
                    )}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className={`flex h-[38px] items-center rounded-full border ${errors.length ? "border-error" : "border-line"}`}>
                        <button type="button" aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => setQty(item.quantity - 1)} className={`${site.focus} size-[38px] rounded-full disabled:opacity-35`}>
                          −
                        </button>
                        <label htmlFor={qtyId} className="sr-only">
                          Quantity
                        </label>
                        <QuantityInput id={qtyId} quantity={item.quantity} onChange={setQty} />
                        <button type="button" aria-label="Increase quantity" onClick={() => setQty(item.quantity + 1)} className={`${site.focus} size-[38px] rounded-full`}>
                          +
                        </button>
                      </div>
                      <button type="button" className={`${site.focus} text-[13.5px] text-muted underline`} onClick={() => enquiryList.remove(item.productId, item.variantId)}>
                        Remove{line ? <span className="sr-only"> {line.name}</span> : null}
                      </button>
                    </div>
                    {errors.map((e) => (
                      <p key={e.code} role="alert" className={`${site.error} mt-1.5`}>
                        {e.message}
                      </p>
                    ))}
                  </div>
                  <div className="text-right font-bold tabular-nums text-plum">{line && rupees(line.lineTotal)}</div>
                </li>
              );
            })}
          </ul>
          <Link href="/products" className={`${site.more} mt-3 inline-block`}>
            ← Add more products
          </Link>
        </div>

        <form
          aria-label="Send enquiry"
          className={`${site.card} relative flex flex-col gap-3.5 p-5 lg:sticky lg:top-24`}
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setPending(true);
            setError(null);
            const r = await postForm("/api/v1/enquiries", {
              name: fd.get("name"),
              mobile: fd.get("mobile"),
              city: fd.get("city"),
              email: fd.get("email"),
              message: fd.get("message"),
              marketingConsent: fd.get("marketingConsent") === "on",
              website: fd.get("website"),
              lines: items,
            });
            setPending(false);
            if ("error" in r) return setError(r.error);
            setSent({ enquiryNumber: r.enquiryNumber, check, mobile: String(fd.get("mobile")) });
            enquiryList.clear();
          }}
        >
          <div className="flex items-baseline">
            <span className="font-bold">Indicative value</span>
            <span data-testid="indicative-total" className="ml-auto font-serif text-[30px] tabular-nums text-plum">
              {rupees(check.total)}
            </span>
          </div>
          <p className="-mt-2.5 text-[12.5px] tabular-nums text-muted">
            {units} product{units === 1 ? "" : "s"} · final price confirmed by us
            {check.rules.movEnabled && ` · minimum enquiry ${rupees(check.rules.movAmount)}`}
          </p>
          {(listErrors.length > 0 || lineProblems > 0) && (
            <div role="alert" className="rounded-xl bg-warn-soft px-3 py-2.5 text-[13.5px] tabular-nums text-peach-ink">
              {listErrors.map((e) => (
                <p key={e.code}>{e.message}</p>
              ))}
              {lineProblems > 0 && <p>Some products in your list need a change: see the notes next to them.</p>}
            </div>
          )}

          <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
            <Field id="name" label="Your name">
              <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" placeholder="Full name" className={site.input} />
            </Field>
            <Field id="mobile" label="Mobile number" hint="10-digit Indian mobile">
              <MobileInput />
            </Field>
            <Field id="city" label="City" hint="helps us quote delivery">
              <input id="city" name="city" required maxLength={80} autoComplete="address-level2" placeholder="e.g. Pune" aria-describedby="city-hint" className={site.input} />
            </Field>
            <Field id="email" label="Email" hint="optional">
              <input id="email" name="email" type="email" autoComplete="email" maxLength={200} aria-describedby="email-hint" className={site.input} />
            </Field>
            <Field id="message" label="Message" hint="optional">
              <textarea id="message" name="message" rows={2} maxLength={1000} placeholder="Gift wrap, delivery date, colours…" aria-describedby="message-hint" className={site.textarea} />
            </Field>
            <OffersTick />
            <Honeypot />
          </div>

          {error && (
            <div role="alert" className={site.error}>
              {(error.errors ?? [error]).map((e) => (
                <p key={e.message}>{e.message}</p>
              ))}
            </div>
          )}
          <button type="submit" disabled={pending || !check.ok} className={`${site.button} h-[50px]`}>
            {pending ? "Sending…" : "Send enquiry"}
          </button>
          <WhatsAppButton href={whatsappLink(storeWhatsapp, check)} />
          <p className="text-xs text-muted">This is an enquiry, not an order or payment. Values are indicative and exclude delivery.</p>
        </form>
      </div>
    </div>
  );
}

/** Typing updates the list as soon as the number is valid; the buttons beside it update the text. */
function QuantityInput({ id, quantity, onChange }: { id: string; quantity: number; onChange: (q: number) => void }) {
  const [text, setText] = useState(String(quantity));
  const [shown, setShown] = useState(quantity);
  if (shown !== quantity) {
    // changed by the − / + buttons or another tab
    setShown(quantity);
    if (Number(text) !== quantity) setText(String(quantity));
  }
  return (
    <input
      id={id}
      inputMode="numeric"
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, "");
        setText(t);
        if (Number(t) >= 1) onChange(Number(t));
      }}
      className={`${site.focus} w-12 bg-transparent text-center font-bold tabular-nums`}
    />
  );
}

/** Opens WhatsApp with the list prefilled. It saves nothing and confirms nothing (CLAUDE.md rule 11). */
export function WhatsAppButton({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${site.buttonWhatsApp} h-[46px]`}>
      <WhatsAppIcon />
      Send this list on WhatsApp
    </a>
  );
}
