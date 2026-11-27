import Image from "next/image";
import Link from "next/link";
import { ui } from "../../../_ui/styles";
import { AVAILABILITY_LABEL, CategoryOptions, rupees, STATUS_LABEL, StatusBadge } from "../_shared";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";
import { listProducts, PRODUCT_SORTS, productFiltersFrom } from "@/modules/catalogue/products";

export const instant = false;

export default async function ProductsPage({ searchParams }: PageProps<"/admin/catalogue/products">) {
  const actor = await requireAdmin("products.view");
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters = productFiltersFrom(get);
  const [{ rows, total, page, pageSize }, categories] = await Promise.all([listProducts(db, actor, filters), listCategories(db, actor)]);
  const canEdit = can(actor, "products.edit");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...sp, page: String(p) }).filter(([, v]) => typeof v === "string") as [string, string][]);
    return `?${q}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={ui.h1}>Products</h1>
        {canEdit && (
          <Link href="/admin/catalogue/products/new" className={ui.primary}>
            Add product
          </Link>
        )}
      </div>

      <form className={`${ui.card} grid gap-4 sm:grid-cols-4 sm:items-end`} aria-label="Search and filter products">
        <div className="sm:col-span-2">
          <label htmlFor="q" className={ui.label}>
            Search name or SKU
          </label>
          <input id="q" name="q" type="search" defaultValue={filters.q} className={ui.input} />
        </div>
        <div>
          <label htmlFor="category" className={ui.label}>
            Category
          </label>
          <select id="category" name="category" defaultValue={filters.categoryId ?? ""} className={ui.input}>
            <option value="">All</option>
            <CategoryOptions categories={categories} />
          </select>
        </div>
        <div>
          <label htmlFor="sort" className={ui.label}>
            Sort
          </label>
          <select id="sort" name="sort" defaultValue={filters.sort ?? "newest"} className={ui.input}>
            {Object.entries(PRODUCT_SORTS).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="status" className={ui.label}>
            Status
          </label>
          <select id="status" name="status" defaultValue={filters.status ?? ""} className={ui.input}>
            <option value="">All</option>
            {Object.entries(STATUS_LABEL).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="availability" className={ui.label}>
            Availability
          </label>
          <select id="availability" name="availability" defaultValue={filters.availability ?? ""} className={ui.input}>
            <option value="">All</option>
            {Object.entries(AVAILABILITY_LABEL).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="flex gap-4 text-sm sm:pb-2">
          <legend className="sr-only">Show only</legend>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="featured" value="1" defaultChecked={filters.isFeatured} className={ui.focus} /> Featured
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="new" value="1" defaultChecked={filters.isNew} className={ui.focus} /> New
          </label>
        </fieldset>
        <button type="submit" className={ui.secondary}>
          Apply
        </button>
      </form>

      <section className={`${ui.card} overflow-x-auto`} aria-label="Product list">
        <p className="text-sm text-neutral-700">
          {total} product{total === 1 ? "" : "s"}
        </p>
        <table className={`${ui.table} mt-3`}>
          <thead>
            <tr>
              <th className={ui.th}>
                <span className="sr-only">Image</span>
              </th>
              <th className={ui.th}>Product</th>
              <th className={ui.th}>Category</th>
              <th className={ui.th}>Price</th>
              <th className={ui.th}>Min. qty</th>
              <th className={ui.th}>Availability</th>
              <th className={ui.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className={ui.td}>
                  {p.thumbnail ? (
                    <Image src={`/media/${p.thumbnail}`} alt="" width={48} height={48} unoptimized className="size-12 rounded object-cover" />
                  ) : (
                    <span className="block size-12 rounded bg-neutral-100" />
                  )}
                </td>
                <td className={ui.td}>
                  {canEdit ? (
                    <Link href={`/admin/catalogue/products/${p.id}`} className={ui.link}>
                      {p.name}
                    </Link>
                  ) : (
                    p.name
                  )}
                  <span className="block text-xs text-neutral-600">
                    {[p.sku, p.isFeatured && "Featured", p.isNew && "New"].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td className={ui.td}>{p.categoryName}</td>
                <td className={ui.td}>
                  {rupees(p.sellingPrice)}
                  {p.mrp && <span className="block text-xs text-neutral-600 line-through">{rupees(p.mrp)}</span>}
                </td>
                <td className={ui.td}>{p.minimumQuantity}</td>
                <td className={ui.td}>{AVAILABILITY_LABEL[p.availabilityStatus]}</td>
                <td className={ui.td}>
                  <StatusBadge status={p.productStatus} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className={`${ui.td} text-neutral-600`}>
                  No products match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className={ui.link}>
                ← Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={pageHref(page + 1)} className={ui.link}>
                Next →
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
