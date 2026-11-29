import type { Availability } from "./products";
import { toPaise } from "./input";

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: "Available",
  out_of_stock: "Out of stock",
  enquire: "Enquire for availability",
};

const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Display only (the stored value stays an exact string): ₹1,499 or ₹175.50. */
export const rupees = (amount: string) => `₹${(/\.(?!0+$)\d+$/.test(amount) ? paise : whole).format(Number(amount))}`;

/** Show MRP only when it is above the selling price. */
export const showMrp = (mrp: string | null, price: string): mrp is string => mrp !== null && toPaise(mrp) > toPaise(price);
