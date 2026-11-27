import type { Availability, ProductStatus } from "@/modules/catalogue/products";

export const STATUS_LABEL: Record<ProductStatus, string> = { draft: "Draft", published: "Published", inactive: "Inactive" };
export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: "Available",
  out_of_stock: "Out of stock",
  enquire: "Enquire for availability",
};

const STATUS_STYLE: Record<ProductStatus, string> = {
  published: "bg-green-100 text-green-900",
  draft: "bg-neutral-100 text-neutral-800",
  inactive: "bg-red-50 text-red-900",
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
/** Display only: the stored value stays an exact string. */
export const rupees = (amount: string) => `₹${inr.format(Number(amount))}`;

type CategoryOption = { id: number; name: string; parentId: number | null; status: string };

/** Top categories, each followed by its subcategories (indented). */
export function CategoryOptions({ categories }: { categories: CategoryOption[] }) {
  return categories.map((c) => (
    <option key={c.id} value={c.id}>
      {c.parentId ? `   ↳ ${c.name}` : c.name}
      {c.status === "inactive" ? " (hidden)" : ""}
    </option>
  ));
}
