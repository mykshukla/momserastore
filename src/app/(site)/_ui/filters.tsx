import Link from "next/link";
import type { ReactNode } from "react";
import { AutoForm } from "./auto-form";
import { site } from "./styles";
import type { listPublicCategories, listPublicPriceRanges, PublicProductFilters } from "@/modules/catalogue/public";

type Categories = Awaited<ReturnType<typeof listPublicCategories>>;
type Ranges = Awaited<ReturnType<typeof listPublicPriceRanges>>;

/** The query string values to keep on links. */
export function queryOf(sp: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "page"));
}

/** The current query with some keys changed (undefined removes a key). Paging always restarts. */
function withQuery(query: Record<string, string>, change: Record<string, string | undefined>) {
  const next = { ...query, ...change };
  const clean = Object.fromEntries(Object.entries(next).filter((e): e is [string, string] => e[1] !== undefined && e[1] !== ""));
  const qs = new URLSearchParams(clean).toString();
  return qs ? `?${qs}` : "?";
}

const SORTS = { newest: "New arrivals", name: "Name A–Z", price_asc: "Price: low to high", price_desc: "Price: high to low" } as const;
const except = (q: Record<string, string>, ...keys: string[]) => Object.fromEntries(Object.entries(q).filter(([k]) => !keys.includes(k)));

/** Breadcrumb, title, count and sort, as in the design's shop header. */
export function ShopHeader({ crumbs, title, total, query, filters }: { crumbs: ReactNode; title: string; total: number; query: Record<string, string>; filters: PublicProductFilters }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-1.5 text-[13px] text-muted">
        {crumbs}
      </nav>
      <div className="mb-[18px] flex flex-wrap items-end gap-3">
        <h1 className={site.h1}>{title}</h1>
        <span className="pb-1.5 tabular-nums text-muted">
          {total} product{total === 1 ? "" : "s"}
        </span>
        <AutoForm keep={except(query, "sort")} label="Sort products" className="ml-auto flex items-center gap-2">
          <label htmlFor="sort" className="text-[13px] text-muted">
            Sort
          </label>
          <select id="sort" name="sort" defaultValue={filters.sort ?? "newest"} className={`${site.focus} h-[38px] rounded-full border border-line bg-white px-3`}>
            {Object.entries(SORTS).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </AutoForm>
      </div>
    </>
  );
}

/** SRS 3.4 filters as a sidebar of links (they work without JavaScript, and the URL can be shared). */
export function ShopSidebar({
  query,
  filters,
  categories,
  currentCategory,
  priceRanges,
}: {
  query: Record<string, string>;
  filters: PublicProductFilters;
  /** On /products the links filter in place; on a category page they go to that category's page. */
  categories: Categories;
  currentCategory?: { id: number; slug: string };
  priceRanges: Ranges;
}) {
  const onCategoryPage = currentCategory !== undefined;
  const activeCat = currentCategory?.id ?? filters.categoryId;
  const total = categories.reduce((n, c) => n + c.productCount, 0);
  const catLink = (c: { id: number; slug: string } | null) =>
    onCategoryPage ? (c ? `/category/${c.slug}${withQuery(except(query, "category"), {})}` : `/products${withQuery(except(query, "category"), {})}`) : withQuery(query, { category: c ? String(c.id) : undefined });
  const countClass = (active: boolean) => `ml-auto text-[12.5px] font-normal tabular-nums ${active ? "text-muted" : "text-faint"}`;
  const catClass = (active: boolean) =>
    `${site.focus} flex w-full items-center gap-2 rounded-[10px] px-2.5 py-[7px] text-left ${active ? "bg-lilac font-bold text-grape" : "font-medium text-ink hover:bg-soft"}`;
  const chip = (active: boolean) =>
    `${site.focus} flex h-[34px] items-center rounded-full border px-3 text-[13px] font-semibold tabular-nums ${active ? "border-grape bg-grape text-white" : "border-line bg-white text-ink hover:border-grape"}`;
  const hasFilters = Boolean(filters.categoryId || filters.priceRangeId || filters.hideUnavailable || filters.q || filters.isFeatured || filters.isNew);

  return (
    <aside aria-label="Filters" className="flex flex-col gap-5">
      <nav aria-labelledby="f-cat">
        <h2 id="f-cat" className={`${site.overline} mb-2`}>
          Category
        </h2>
        <ul>
          <li>
            <Link href={catLink(null)} aria-current={!activeCat ? "page" : undefined} className={catClass(!activeCat)}>
              All categories <span className={countClass(!activeCat)}>{total}</span>
            </Link>
          </li>
          {categories.flatMap((c) => [
            <li key={c.id}>
              <Link href={catLink(c)} aria-current={activeCat === c.id ? "page" : undefined} className={catClass(activeCat === c.id)}>
                {c.name} <span className={countClass(activeCat === c.id)}>{c.productCount}</span>
              </Link>
            </li>,
            ...c.children.map((s) => (
              <li key={s.id}>
                <Link href={catLink(s)} aria-current={activeCat === s.id ? "page" : undefined} className={`${catClass(activeCat === s.id)} pl-6`}>
                  {s.name} <span className={countClass(activeCat === s.id)}>{s.productCount}</span>
                </Link>
              </li>
            )),
          ])}
        </ul>
      </nav>
      {priceRanges.length > 0 && (
        <nav aria-labelledby="f-price">
          <h2 id="f-price" className={`${site.overline} mb-2`}>
            Price
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            <li>
              <Link href={withQuery(query, { price: undefined })} aria-current={!filters.priceRangeId ? "page" : undefined} className={chip(!filters.priceRangeId)}>
                Any
              </Link>
            </li>
            {priceRanges.map((r) => (
              <li key={r.id}>
                <Link href={withQuery(query, { price: String(r.id) })} aria-current={filters.priceRangeId === r.id ? "page" : undefined} className={chip(filters.priceRangeId === r.id)}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div>
        <h2 className={`${site.overline} mb-2`}>Availability</h2>
        <AutoForm keep={except(query, "hide")} label="Availability">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="hide" value="1" defaultChecked={filters.hideUnavailable} className={`${site.focus} size-4 accent-grape`} />
            Hide unavailable items
          </label>
        </AutoForm>
      </div>
      {hasFilters && (
        <Link href={onCategoryPage ? "?" : "/products"} className={`${site.more} self-start`}>
          Clear all filters
        </Link>
      )}
    </aside>
  );
}

/** Two-column shop layout: filters on the left, products on the right. */
export function ShopLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-start gap-7 md:grid-cols-[230px_minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)]">
      {sidebar}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
