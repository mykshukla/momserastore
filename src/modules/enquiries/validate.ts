import { z } from "zod";
import type { DbOrTx } from "@/db";
import { AVAILABILITY_LABEL, rupees } from "@/modules/catalogue/format";
import { loadEnquirableProducts } from "@/modules/catalogue/public";
import { getEnquiryRules, type EnquiryRules } from "@/modules/settings/enquiry-rules";

// SRS 4.2. Only product id, variant id and quantity are read from the browser. Every price, MOQ,
// status and total is read or computed here from the database (CLAUDE.md rule 5). Money is
// computed in integer paise with BigInt, so there is no float error and no size limit.

const lineSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullish(),
  quantity: z.number().int().min(1).max(2_147_483_647),
});
// shortcut: at most 100 different lines per enquiry, a technical guard against abuse; raise if the owner needs more.
const listSchema = z.array(lineSchema).max(100);

export type EnquiryErrorCode =
  | "invalid_input"
  | "empty_list"
  | "product_unavailable"
  | "product_out_of_stock"
  | "variant_required"
  | "variant_unavailable"
  | "below_minimum_quantity"
  | "below_minimum_order_value"
  | "value_too_large";

export type EnquiryError = { code: EnquiryErrorCode; message: string; productId?: number; variantId?: number | null };

export type EnquiryLine = {
  productId: number;
  variantId: number | null;
  slug: string;
  name: string;
  variantLabel: string | null;
  image: { path: string; alt: string } | null;
  unitPrice: string;
  minimumQuantity: number;
  quantity: number;
  lineTotal: string;
};

export type EnquiryCheck = {
  ok: boolean;
  lines: EnquiryLine[];
  /** Combined indicative value of the priced lines. Never a payable amount. */
  total: string;
  rules: Pick<EnquiryRules, "movAmount" | "movEnabled">;
  errors: EnquiryError[];
};

const ZERO = BigInt(0);
const HUNDRED = BigInt(100); // no bigint literals: tsconfig targets ES2017

const paise = (amount: string) => {
  const [r, p = ""] = amount.split(".");
  return BigInt(r) * HUNDRED + BigInt(p.padEnd(2, "0"));
};
const fromPaise = (p: bigint) => `${p / HUNDRED}.${String(p % HUNDRED).padStart(2, "0")}`;
const MAX_STORABLE = paise("9999999999.99"); // numeric(12,2) capacity, not a business limit

export async function validateEnquiryList(db: DbOrTx, input: unknown): Promise<EnquiryCheck> {
  const rules = await getEnquiryRules(db);
  const result = (lines: EnquiryLine[], total: bigint, errors: EnquiryError[]): EnquiryCheck => ({
    ok: errors.length === 0,
    lines,
    total: fromPaise(total),
    rules: { movAmount: rules.movAmount, movEnabled: rules.movEnabled },
    errors,
  });

  const parsed = listSchema.safeParse(input);
  if (!parsed.success) {
    return result([], ZERO, [{ code: "invalid_input", message: "The Enquiry List could not be read. Please add the products again." }]);
  }
  if (parsed.data.length === 0) return result([], ZERO, [{ code: "empty_list", message: "Your Enquiry List is empty." }]);

  // The same product and variant twice become one line.
  const merged = new Map<string, { productId: number; variantId: number | null; quantity: number }>();
  for (const l of parsed.data) {
    const key = `${l.productId}:${l.variantId ?? ""}`;
    const prev = merged.get(key);
    merged.set(key, { productId: l.productId, variantId: l.variantId ?? null, quantity: (prev?.quantity ?? 0) + l.quantity });
  }

  const products = new Map((await loadEnquirableProducts(db, [...new Set(parsed.data.map((l) => l.productId))])).map((p) => [p.id, p]));
  const lines: EnquiryLine[] = [];
  const errors: EnquiryError[] = [];
  let total = ZERO;

  for (const { productId, variantId, quantity } of merged.values()) {
    const p = products.get(productId);
    const at = { productId, variantId };
    if (!p) {
      // Never name a product that is not public.
      errors.push({ ...at, code: "product_unavailable", message: "A product in your list is no longer available. Please remove it." });
      continue;
    }
    const variant = variantId === null ? null : (p.variants.find((v) => v.id === variantId) ?? undefined);
    if (variant === undefined) {
      errors.push({ ...at, code: "variant_unavailable", message: `${p.name}: the option you chose is no longer available. Please choose again.` });
      continue;
    }
    if (variant === null && p.variants.length > 0) {
      errors.push({ ...at, code: "variant_required", message: `${p.name}: please choose an option (${p.variants[0].name}).` });
      continue;
    }
    const unit = paise(p.sellingPrice) + (variant?.additionalPrice ? paise(variant.additionalPrice) : ZERO);
    const lineTotal = unit * BigInt(quantity);
    total += lineTotal;
    lines.push({
      productId,
      variantId,
      slug: p.slug,
      name: p.name,
      variantLabel: variant ? `${variant.name}: ${variant.value}` : null,
      image: p.image,
      unitPrice: fromPaise(unit),
      minimumQuantity: p.minimumQuantity,
      quantity,
      lineTotal: fromPaise(lineTotal),
    });
    if (rules.blockedAvailability.includes(p.availabilityStatus)) {
      errors.push({ ...at, code: "product_out_of_stock", message: `${p.name} is ${AVAILABILITY_LABEL[p.availabilityStatus].toLowerCase()}. Please remove it.` });
    } else if (quantity < p.minimumQuantity) {
      errors.push({
        ...at,
        code: "below_minimum_quantity",
        message: `${p.name}: the minimum quantity is ${p.minimumQuantity}. You asked for ${quantity}.`,
      });
    }
  }

  if (total > MAX_STORABLE) {
    errors.push({ code: "value_too_large", message: "This list is too large for one enquiry. Please split it or contact the store." });
  } else if (errors.length === 0 && rules.movEnabled && total < paise(rules.movAmount)) {
    // MOV is checked on the combined value once every line is valid (SRS 4.2 step 15).
    errors.push({
      code: "below_minimum_order_value",
      message: `The combined indicative value is ${rupees(fromPaise(total))}. The minimum for an enquiry is ${rupees(rules.movAmount)}.`,
    });
  }
  return result(lines, total, errors);
}
