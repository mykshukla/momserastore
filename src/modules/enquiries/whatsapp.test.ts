import { describe, expect, it } from "vitest";
import { whatsappLink } from "./whatsapp";

const lines = [
  { productId: 12, name: "Gel pen", variantLabel: null, unitPrice: "10.00", quantity: 5, lineTotal: "50.00" },
  { productId: 7, name: "T-shirt & cap", variantLabel: "Size: XL", unitPrice: "175.50", quantity: 2, lineTotal: "351.00" },
];

describe("WhatsApp enquiry link (SRS 4.4)", () => {
  it("opens a chat with the store, prefilled with every product name, id, indicative price and quantity", () => {
    const url = new URL(whatsappLink("+91 98765 43210", { lines, total: "401.00" })!);
    expect(url.origin + url.pathname).toBe("https://wa.me/919876543210");
    const text = url.searchParams.get("text")!;
    expect(text).toContain("Gel pen (ID 12) × 5 at ₹10 each = ₹50");
    expect(text).toContain("T-shirt & cap, Size: XL (ID 7) × 2 at ₹175.50 each = ₹351");
    expect(text).toContain("Combined indicative value: ₹401");
    expect(text).not.toMatch(/order (is )?confirmed|confirm(ed)? (my|the) order|payment/i);
    expect(url.search).toContain("%26"); // "&" in a name is encoded, not a new parameter
  });

  it("includes the enquiry number when there is one", () => {
    const text = new URL(whatsappLink("9876543210", { lines, total: "401.00", enquiryNumber: "ME-2026-00007" })!).searchParams.get("text");
    expect(text).toContain("ME-2026-00007");
  });

  it("gives no link when the store has no valid WhatsApp number", () => {
    expect(whatsappLink(null, { lines, total: "1" })).toBeNull();
    expect(whatsappLink("123", { lines, total: "1" })).toBeNull();
  });
});
