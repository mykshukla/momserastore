import Link from "next/link";
import type { ReactNode } from "react";
import { WhatsAppIcon } from "./enquiry-buttons";
import { site } from "./styles";

/** A labelled field. `optional` and `hint` are shown in grey after the label, as in the design. */
export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <div className={site.label}>
      <label htmlFor={id}>
        {label}
        {hint && (
          <span id={`${id}-hint`} className={site.hint}>
            {" "}
            ({hint})
          </span>
        )}
      </label>
      {children}
      {error && <span className={site.error}>{error}</span>}
    </div>
  );
}

/** Bots fill every field; people never see this one. A filled value is refused on the server. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor="website">Website</label>
      <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}

export function OffersTick() {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px]">
      <input type="checkbox" name="marketingConsent" className={`${site.focus} mt-[3px] size-4 accent-grape`} />
      <span>
        Send me offers and new arrivals on WhatsApp <span className="text-faint">(optional)</span>
      </span>
    </label>
  );
}

/** A mobile number field with the +91 prefix shown, as in the design. */
export function MobileInput({ id = "mobile" }: { id?: string }) {
  return (
    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-line focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-grape">
      <span className="flex h-full items-center border-r border-line px-2.5 font-medium tabular-nums text-muted" aria-hidden="true">
        +91
      </span>
      <input
        id={id}
        name="mobile"
        type="tel"
        required
        inputMode="tel"
        autoComplete="tel"
        placeholder="98765 43210"
        aria-describedby={`${id}-hint`}
        className="h-full min-w-0 flex-1 px-3 font-normal tabular-nums outline-none"
      />
    </div>
  );
}

const sentAt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Shown after saving (the design's "Enquiry sent" screen). Clear that this is an enquiry, not an order (SRS 2.4). */
export function Received({
  title,
  body,
  enquiryNumber,
  mobile,
  value,
  items,
  whatsappHref,
}: {
  title: string;
  body: string;
  enquiryNumber: string;
  mobile: string;
  value?: { label: string; text: string } | null;
  items?: { name: string; meta: string }[];
  whatsappHref?: string | null;
}) {
  return (
    <section aria-live="polite" className="mx-auto flex max-w-[720px] flex-col gap-[18px] px-5 pb-16 pt-12">
      <span className="flex size-[52px] items-center justify-center self-start rounded-full bg-lilac text-grape" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m5 12 4.5 4.5L19 7" />
        </svg>
      </span>
      <h1 className="font-serif text-[42px] font-normal leading-[1.05] text-plum">{title}</h1>
      <p className="text-base text-muted-dark">{body}</p>
      <div className="overflow-hidden rounded-[20px] border border-line">
        <dl className="grid grid-cols-[140px_minmax(0,1fr)] gap-x-3.5 gap-y-2 px-[18px] py-4 text-sm">
          <dt className="text-muted">Enquiry ID</dt>
          <dd>
            <strong data-testid="enquiry-number" className="tabular-nums">
              {enquiryNumber}
            </strong>
          </dd>
          <dt className="text-muted">Sent</dt>
          <dd className="tabular-nums">{sentAt.format(new Date())}</dd>
          <dt className="text-muted">We&apos;ll contact</dt>
          <dd className="tabular-nums">{mobile}</dd>
          {value && (
            <>
              <dt className="text-muted">{value.label}</dt>
              <dd className="tabular-nums">{value.text}</dd>
            </>
          )}
        </dl>
        {items && items.length > 0 && (
          <ul className="border-t border-line px-[18px] pb-3 pt-1.5">
            {items.map((l) => (
              <li key={l.name + l.meta} className="flex gap-2.5 border-b border-dashed border-line py-[7px] text-sm">
                <span className="min-w-0 flex-1">{l.name}</span>
                <span className="tabular-nums text-muted">{l.meta}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-[13.5px] text-muted">This is an enquiry, not an order. Nothing is charged and no stock is held until we confirm with you.</p>
      <div className="flex flex-wrap gap-2.5">
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={`${site.focus} inline-flex h-[46px] items-center gap-2 rounded-full bg-whatsapp px-5 font-bold text-white hover:bg-[#186540]`}>
            <WhatsAppIcon />
            Chat with us now
          </a>
        )}
        <Link href="/products" className={`${site.buttonOutline} h-[46px]`}>
          Keep browsing
        </Link>
      </div>
    </section>
  );
}

export type ApiError = { message: string; errors?: { message: string }[] };

/** Posts JSON to a public form endpoint and returns the enquiry number or the problem to show. */
export async function postForm(url: string, body: unknown): Promise<{ enquiryNumber: string } | { error: ApiError }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    return json.ok ? json.data : { error: json.error };
  } catch {
    return { error: { message: "We could not reach the store. Check your connection and try again." } };
  }
}
