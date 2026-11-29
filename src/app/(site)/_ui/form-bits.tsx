import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "./styles";

export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={site.label}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-neutral-600">
          {hint}
        </p>
      )}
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
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name="marketingConsent" className={`${site.focus} mt-1`} />
      <span>Send me offers on WhatsApp (optional). You can ask us to stop at any time.</span>
    </label>
  );
}

/** Shown after saving. Clear that this is an enquiry, not an order (SRS 2.4). */
export function Received({ enquiryNumber, children }: { enquiryNumber: string; children?: ReactNode }) {
  return (
    <section aria-live="polite" className={`${site.card} space-y-3 p-5`}>
      <h2 className={site.h2}>Thank you, we have received your enquiry</h2>
      <p>
        Your enquiry number is <strong data-testid="enquiry-number">{enquiryNumber}</strong>. Please keep it for reference.
      </p>
      <p className="text-sm text-neutral-700">
        This is not an order. The store will contact you to confirm availability, final price and delivery.
      </p>
      {children}
      <Link href="/products" className={site.link}>
        Continue browsing
      </Link>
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
