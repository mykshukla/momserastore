"use client";

import { useState } from "react";
import { Field, Honeypot, OffersTick, postForm, Received, type ApiError } from "../_ui/form-bits";
import { site } from "../_ui/styles";

export function BulkEnquiryForm() {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  if (sent) return <Received enquiryNumber={sent} />;

  return (
    <form
      className={`${site.card} relative grid max-w-2xl gap-4 p-4 sm:grid-cols-2`}
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setPending(true);
        setError(null);
        const r = await postForm("/api/v1/bulk-enquiries", {
          ...Object.fromEntries(fd),
          marketingConsent: fd.get("marketingConsent") === "on",
        });
        setPending(false);
        if ("error" in r) return setError(r.error);
        setSent(r.enquiryNumber);
      }}
    >
      <Field id="name" label="Your name">
        <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className={site.input} />
      </Field>
      <Field id="mobile" label="Mobile number" hint="10-digit Indian mobile number.">
        <input id="mobile" name="mobile" type="tel" required inputMode="tel" autoComplete="tel" aria-describedby="mobile-hint" className={site.input} />
      </Field>
      <div className="sm:col-span-2">
        <Field id="productOrCategory" label="Products or category you need">
          <input id="productOrCategory" name="productOrCategory" required maxLength={200} placeholder="e.g. Return gifts for a birthday" className={site.input} />
        </Field>
      </div>
      <Field id="quantity" label="Quantity">
        <input id="quantity" name="quantity" type="number" min={1} step={1} required className={site.input} />
      </Field>
      <Field id="eventDate" label="Event date (optional)">
        <input id="eventDate" name="eventDate" type="date" className={site.input} />
      </Field>
      <Field id="budgetPerGift" label="Budget per gift in ₹ (optional)">
        <input id="budgetPerGift" name="budgetPerGift" inputMode="decimal" className={site.input} />
      </Field>
      <div className="sm:col-span-2">
        <Field id="message" label="Message (optional)">
          <textarea id="message" name="message" rows={3} maxLength={1000} className={site.input} />
        </Field>
      </div>
      <div className="sm:col-span-2 space-y-3">
        <OffersTick />
        <Honeypot />
        {error && (
          <p role="alert" className="text-sm text-red-800">
            {error.message}
          </p>
        )}
        <button type="submit" disabled={pending} className={`${site.button} disabled:opacity-60`}>
          {pending ? "Sending…" : "Send bulk enquiry"}
        </button>
      </div>
    </form>
  );
}
