import { site } from "./styles";
import { AVAILABILITY_LABEL } from "@/modules/catalogue/format";
import { PRODUCT_SORTS } from "@/modules/catalogue/products";
import type { listPublicCategories, listPublicPriceRanges, PublicProductFilters } from "@/modules/catalogue/public";

type Props = {
  filters: PublicProductFilters;
  priceRanges: Awaited<ReturnType<typeof listPublicPriceRanges>>;
  /** Leave out on a category page, where the category is fixed. */
  categories?: Awaited<ReturnType<typeof listPublicCategories>>;
};

/** SRS 3.4 filters and sorting. A plain GET form: works without JavaScript, and the URL can be shared. */
export function Filters({ filters, priceRanges, categories }: Props) {
  return (
    <form role="search" aria-label="Filter products" className={`${site.card} grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6 lg:items-end`}>
      <div className="sm:col-span-3 lg:col-span-2">
        <label htmlFor="q" className={site.label}>
          Search
        </label>
        <input id="q" name="q" type="search" defaultValue={filters.q} className={site.input} />
      </div>
      {categories && (
        <div>
          <label htmlFor="category" className={site.label}>
            Category
          </label>
          <select id="category" name="category" defaultValue={filters.categoryId ?? ""} className={site.input}>
            <option value="">All</option>
            {categories.flatMap((c) => [
              <option key={c.id} value={c.id}>
                {c.name}
              </option>,
              ...c.children.map((s) => (
                <option key={s.id} value={s.id}>
                  {`   ${s.name}`}
                </option>
              )),
            ])}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="price" className={site.label}>
          Price
        </label>
        <select id="price" name="price" defaultValue={filters.priceRangeId ?? ""} className={site.input}>
          <option value="">Any</option>
          {priceRanges.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="availability" className={site.label}>
          Availability
        </label>
        <select id="availability" name="availability" defaultValue={filters.availability ?? ""} className={site.input}>
          <option value="">Any</option>
          {Object.entries(AVAILABILITY_LABEL).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="sort" className={site.label}>
          Sort
        </label>
        <select id="sort" name="sort" defaultValue={filters.sort ?? "newest"} className={site.input}>
          {Object.entries(PRODUCT_SORTS).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="flex flex-wrap gap-4 text-sm lg:pb-2">
        <legend className="sr-only">Show only</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="featured" value="1" defaultChecked={filters.isFeatured} className={site.focus} /> Featured
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="new" value="1" defaultChecked={filters.isNew} className={site.focus} /> New arrivals
        </label>
      </fieldset>
      <button type="submit" className={site.button}>
        Show products
      </button>
    </form>
  );
}

/** The query string values to keep on page links. */
export function queryOf(sp: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "page"));
}
