import type { Availability } from "./products";
import { toPaise } from "./input";

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: "Available",
  out_of_stock: "Out of stock",
  enquire: "Enquire for availability",
};

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
/** Display only: the stored value stays an exact string. */
export const rupees = (amount: string) => `₹${inr.format(Number(amount))}`;

/** Show MRP only when it is above the selling price. */
export const showMrp = (mrp: string | null, price: string): mrp is string => mrp !== null && toPaise(mrp) > toPaise(price);
