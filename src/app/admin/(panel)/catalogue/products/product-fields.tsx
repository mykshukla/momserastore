import { ui } from "../../../_ui/styles";
import { AVAILABILITY_LABEL, CategoryOptions } from "../_shared";
import type { listCategories } from "@/modules/catalogue/categories";
import type { Availability } from "@/modules/catalogue/products";

type Values = {
  name: string;
  sku: string | null;
  slug: string;
  description: string | null;
  specifications: string | null;
  sellingPrice: string;
  mrp: string | null;
  minimumQuantity: number;
  categoryId: number;
  availabilityStatus: Availability;
  isFeatured: boolean;
  isNew: boolean;
};

/** The product form fields, shared by New and Edit. No maximum on any price (CLAUDE.md rule 3). */
export function ProductFields({ categories, p }: { categories: Awaited<ReturnType<typeof listCategories>>; p?: Values }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="name" className={ui.label}>
          Product name
        </label>
        <input id="name" name="name" required maxLength={200} defaultValue={p?.name} className={ui.input} />
      </div>
      <div>
        <label htmlFor="sellingPrice" className={ui.label}>
          Selling price (₹)
        </label>
        <input
          id="sellingPrice"
          name="sellingPrice"
          required
          inputMode="decimal"
          aria-describedby="sellingPrice-hint"
          defaultValue={p?.sellingPrice}
          className={ui.input}
        />
        <p id="sellingPrice-hint" className={ui.hint}>
          At least ₹1. No upper limit.
        </p>
      </div>
      <div>
        <label htmlFor="mrp" className={ui.label}>
          MRP (₹, optional)
        </label>
        <input id="mrp" name="mrp" inputMode="decimal" aria-describedby="mrp-hint" defaultValue={p?.mrp ?? ""} className={ui.input} />
        <p id="mrp-hint" className={ui.hint}>
          Can&apos;t be lower than the selling price.
        </p>
      </div>
      <div>
        <label htmlFor="minimumQuantity" className={ui.label}>
          Minimum quantity
        </label>
        <input
          id="minimumQuantity"
          name="minimumQuantity"
          type="number"
          min={1}
          step={1}
          required
          defaultValue={p?.minimumQuantity ?? 1}
          className={ui.input}
        />
      </div>
      <div>
        <label htmlFor="categoryId" className={ui.label}>
          Category
        </label>
        <select id="categoryId" name="categoryId" required defaultValue={p?.categoryId ?? ""} className={ui.input}>
          <option value="" disabled>
            Choose a category
          </option>
          <CategoryOptions categories={categories} />
        </select>
      </div>
      <div>
        <label htmlFor="availabilityStatus" className={ui.label}>
          Availability
        </label>
        <select id="availabilityStatus" name="availabilityStatus" defaultValue={p?.availabilityStatus ?? "available"} className={ui.input}>
          {Object.entries(AVAILABILITY_LABEL).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="sku" className={ui.label}>
          SKU (optional)
        </label>
        <input id="sku" name="sku" maxLength={60} defaultValue={p?.sku ?? ""} className={ui.input} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="description" className={ui.label}>
          Description (optional)
        </label>
        <textarea id="description" name="description" rows={4} maxLength={5000} defaultValue={p?.description ?? ""} className={ui.input} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="specifications" className={ui.label}>
          Details table (optional)
        </label>
        <textarea
          id="specifications"
          name="specifications"
          rows={4}
          maxLength={3000}
          defaultValue={p?.specifications ?? ""}
          placeholder={"Material: 100% organic cotton muslin\nSize: 120 × 120 cm each\nDelivery: 2–5 days after confirmation"}
          aria-describedby="specifications-hint"
          className={ui.input}
        />
        <p id="specifications-hint" className="mt-1 text-xs text-neutral-600">
          One line per row, written as Label: value. Shown as a table on the product page.
        </p>
      </div>
      {p && (
        <div className="sm:col-span-2">
          <label htmlFor="slug" className={ui.label}>
            Web address
          </label>
          <input id="slug" name="slug" maxLength={80} defaultValue={p.slug} aria-describedby="slug-hint" className={ui.input} />
          <p id="slug-hint" className={ui.hint}>
            Lower-case letters, numbers and dashes. Changing it changes the product&apos;s link.
          </p>
        </div>
      )}
      <fieldset className="sm:col-span-2">
        <legend className={ui.label}>Show in</legend>
        <div className="mt-1 flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isFeatured" defaultChecked={p?.isFeatured} className={ui.focus} /> Featured products
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isNew" defaultChecked={p?.isNew} className={ui.focus} /> New arrivals
          </label>
        </div>
      </fieldset>
    </div>
  );
}
