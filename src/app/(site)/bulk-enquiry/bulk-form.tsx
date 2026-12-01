"use client";

import { useState } from "react";
import { Field, Honeypot, MobileInput, OffersTick, postForm, Received, type ApiError } from "../_ui/form-bits";
import { site } from "../_ui/styles";
import { rupees } from "@/modules/catalogue/format";
import { parseIndianMobile } from "@/modules/enquiries/mobile";
import { OCCASIONS } from "@/modules/enquiries/occasions";

export function BulkEnquiryForm({ storeWhatsapp }: { storeWhatsapp: string | null }) {
  const [sent, setSent] = useState<{ enquiryNumber: string; mobile: string; budget: string; quantity: string; what: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  if (sent) {
    const m = parseIndianMobile(sent.mobile);
    const to = storeWhatsapp ? parseIndianMobile(storeWhatsapp) : null;
    const text = `Hello Mom's Era Store, this is about my bulk enquiry ${sent.enquiryNumber}.`;
    return (
      <div className="md:col-span-2">
        <Received
          title="Quote request sent"
          body="Thank you. We'll send options within your budget on WhatsApp."
          enquiryNumber={sent.enquiryNumber}
          mobile={m ? `+91 ${m.slice(3, 8)} ${m.slice(8)}` : sent.mobile}
          value={sent.budget ? { label: "Budget per gift", text: rupees(sent.budget) } : null}
          items={[{ name: sent.what, meta: `${sent.quantity} pieces` }]}
          whatsappHref={to ? `https://wa.me/${to.slice(1)}?text=${encodeURIComponent(text)}` : null}
        />
      </div>
    );
  }

  return (
    <form
      aria-label="Request a quote"
      className={`${site.card} relative flex flex-col gap-3 p-[22px]`}
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setPending(true);
        setError(null);
        const r = await postForm("/api/v1/bulk-enquiries", {
          ...Object.fromEntries(fd),
          occasion: fd.get("occasion") || null,
          marketingConsent: fd.get("marketingConsent") === "on",
        });
        setPending(false);
        if ("error" in r) return setError(r.error);
        setSent({
          enquiryNumber: r.enquiryNumber,
          mobile: String(fd.get("mobile")),
          budget: String(fd.get("budgetPerGift") ?? "").trim(),
          quantity: String(fd.get("quantity")),
          what: String(fd.get("productOrCategory")),
        });
      }}
    >
      <h2 className={site.h3}>Request a quote</h2>
      <fieldset>
        <legend className="mb-1 text-[13px] font-semibold">
          Occasion <span className={site.hint}>(optional)</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {OCCASIONS.map((o) => (
            <label
              key={o}
              className="flex h-9 cursor-pointer items-center rounded-full border-[1.5px] border-line px-[13px] text-[13px] font-semibold has-[:checked]:border-grape has-[:checked]:bg-lilac has-[:checked]:text-grape has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-grape"
            >
              <input type="radio" name="occasion" value={o} className="sr-only" />
              {o}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="productOrCategory" label="What would you like?">
        <input id="productOrCategory" name="productOrCategory" required maxLength={200} placeholder="e.g. Crayon pouches, steel tiffins" className={site.input} />
      </Field>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Field id="quantity" label="Number of gifts">
          <input id="quantity" name="quantity" inputMode="numeric" pattern="[0-9]*" required placeholder="e.g. 40" className={`${site.input} tabular-nums`} />
        </Field>
        <Field id="eventDate" label="Event date" hint="optional">
          <input id="eventDate" name="eventDate" type="date" aria-describedby="eventDate-hint" className={site.input} />
        </Field>
        <Field id="budgetPerGift" label="Budget per gift" hint="optional">
          <div className="flex h-11 items-center overflow-hidden rounded-xl border border-line focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-grape">
            <span className="px-2.5 font-medium text-muted" aria-hidden="true">
              ₹
            </span>
            <input id="budgetPerGift" name="budgetPerGift" inputMode="decimal" placeholder="150" aria-describedby="budgetPerGift-hint" className="h-full min-w-0 flex-1 pr-2 font-normal tabular-nums outline-none" />
          </div>
        </Field>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field id="name" label="Your name">
          <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className={site.input} />
        </Field>
        <Field id="mobile" label="Mobile number" hint="10-digit Indian mobile">
          <MobileInput />
        </Field>
      </div>
      <Field id="message" label="Anything else" hint="optional">
        <textarea id="message" name="message" rows={2} maxLength={1000} placeholder="Age group, theme colours, name tags…" aria-describedby="message-hint" className={site.textarea} />
      </Field>
      <OffersTick />
      <Honeypot />
      {error && (
        <p role="alert" className={site.error}>
          {error.message}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${site.button} h-[50px]`}>
        {pending ? "Sending…" : "Request quote"}
      </button>
    </form>
  );
}
