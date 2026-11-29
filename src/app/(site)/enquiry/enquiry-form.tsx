"use client";

import Link from "next/link";
import { useState } from "react";
import { WhatsAppButton } from "../enquiry-list/enquiry-list-view";
import { enquiryList, useEnquiryList } from "../_ui/enquiry-list-store";
import { Field, Honeypot, OffersTick, postForm, Received, type ApiError } from "../_ui/form-bits";
import { site } from "../_ui/styles";
import { useEnquiryCheck } from "../_ui/use-enquiry-check";
import type { EnquiryCheck } from "@/modules/enquiries/validate";
import { whatsappLink } from "@/modules/enquiries/whatsapp";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** SRS 4.3: contact details plus the Enquiry List. The server checks the list again on submit. */
export function EnquiryForm({ storeWhatsapp }: { storeWhatsapp: string | null }) {
  const items = useEnquiryList();
  const check = useEnquiryCheck(items);
  const [sent, setSent] = useState<{ enquiryNumber: string; check: EnquiryCheck } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);

  if (sent) {
    return (
      <Received enquiryNumber={sent.enquiryNumber}>
        <WhatsAppButton href={whatsappLink(storeWhatsapp, { ...sent.check, enquiryNumber: sent.enquiryNumber })} />
      </Received>
    );
  }
  if (items === null || (items.length > 0 && !check)) return <p className="text-neutral-700">Loading your Enquiry List…</p>;
  if (items.length === 0 || !check) {
    return (
      <p className="text-neutral-700">
        Your Enquiry List is empty.{" "}
        <Link href="/products" className={site.link}>
          Browse products
        </Link>{" "}
        or send a{" "}
        <Link href="/bulk-enquiry" className={site.link}>
          bulk or return-gift enquiry
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
      <form
        className={`${site.card} relative space-y-4 p-4`}
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setPending(true);
          setError(null);
          const r = await postForm("/api/v1/enquiries", {
            name: fd.get("name"),
            mobile: fd.get("mobile"),
            email: fd.get("email"),
            message: fd.get("message"),
            marketingConsent: fd.get("marketingConsent") === "on",
            website: fd.get("website"),
            lines: items,
          });
          setPending(false);
          if ("error" in r) return setError(r.error);
          setSent({ enquiryNumber: r.enquiryNumber, check });
          enquiryList.clear();
        }}
      >
        <Field id="name" label="Your name">
          <input id="name" name="name" required minLength={2} maxLength={100} autoComplete="name" className={site.input} />
        </Field>
        <Field id="mobile" label="Mobile number" hint="10-digit Indian mobile number.">
          <input id="mobile" name="mobile" type="tel" required inputMode="tel" autoComplete="tel" aria-describedby="mobile-hint" className={site.input} />
        </Field>
        <Field id="email" label="Email (optional)">
          <input id="email" name="email" type="email" autoComplete="email" maxLength={200} className={site.input} />
        </Field>
        <Field id="message" label="Message (optional)">
          <textarea id="message" name="message" rows={3} maxLength={1000} className={site.input} />
        </Field>
        <OffersTick />
        <Honeypot />
        {error && (
          <div role="alert" className="text-sm text-red-800">
            {(error.errors ?? [error]).map((e) => (
              <p key={e.message}>{e.message}</p>
            ))}
            {error.errors && (
              <Link href="/enquiry-list" className={site.link}>
                Review your Enquiry List
              </Link>
            )}
          </div>
        )}
        <button type="submit" disabled={pending || !check.ok} className={`${site.button} disabled:opacity-60`}>
          {pending ? "Sending…" : "Send enquiry"}
        </button>
        <p className="text-xs text-neutral-600">Sending an enquiry does not place an order or take payment.</p>
      </form>

      <aside aria-labelledby="your-list" className={`${site.card} space-y-2 p-4 text-sm`}>
        <h2 id="your-list" className={site.h2}>
          Your Enquiry List
        </h2>
        <ul className="space-y-1">
          {check.lines.map((l) => (
            <li key={`${l.productId}:${l.variantId}`}>
              {l.name}
              {l.variantLabel && `, ${l.variantLabel}`} × {l.quantity}
            </li>
          ))}
        </ul>
        <p className="font-medium">Combined indicative value: ₹{inr.format(Number(check.total))}</p>
        {!check.ok && (
          <p role="alert" className="text-red-800">
            {check.errors[0]?.message}{" "}
            <Link href="/enquiry-list" className={site.link}>
              Fix it in your Enquiry List
            </Link>
          </p>
        )}
        <Link href="/enquiry-list" className={site.link}>
          Change the list
        </Link>
      </aside>
    </div>
  );
}
