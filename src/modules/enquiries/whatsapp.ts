import { rupees } from "@/modules/catalogue/format";
import { parseIndianMobile } from "./mobile";

type Line = { productId: number; name: string; variantLabel: string | null; unitPrice: string; quantity: number; lineTotal: string };

/**
 * SRS 4.4: a wa.me link to the store, prefilled with the list. Opening it saves nothing and confirms
 * nothing (CLAUDE.md rule 11). Null when the store has no valid WhatsApp number in settings.
 */
export function whatsappLink(storeNumber: string | null, list: { lines: Line[]; total: string; enquiryNumber?: string }) {
  const to = storeNumber ? parseIndianMobile(storeNumber) : null;
  if (!to) return null;
  const text = [
    list.enquiryNumber ? `Hello Mom's Era Store, this is about my enquiry ${list.enquiryNumber}.` : "Hello Mom's Era Store, I would like to enquire about:",
    "",
    ...list.lines.map(
      (l) => `• ${l.name}${l.variantLabel ? `, ${l.variantLabel}` : ""} (ID ${l.productId}) × ${l.quantity} at ${rupees(l.unitPrice)} each = ${rupees(l.lineTotal)}`,
    ),
    "",
    `Combined indicative value: ${rupees(list.total)}`,
    "Please let me know availability, final price and delivery.",
  ].join("\n");
  return `https://wa.me/${to.slice(1)}?text=${encodeURIComponent(text)}`;
}
