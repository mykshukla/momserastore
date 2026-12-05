import Link from "next/link";
import type { ReactNode } from "react";
import { AutoForm } from "@/app/(site)/_ui/auto-form";
import { ui } from "./styles";

// D-021: the same search, filter and paging controls on every admin list. Filters live in the URL
// (plain GET forms), so a filtered page can be bookmarked and works without JavaScript.

export type SearchParams = Record<string, string | string[] | undefined>;
export const PAGE_SIZES = [10, 20, 50, 100, 200] as const;

/** Reads `?page=` and `?rows=` and gives a getter for the other string params. */
export function listParams(sp: SearchParams, defaultSize = 20) {
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const rows = Number(get("rows"));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(rows) ? rows : defaultSize;
  const page = Math.max(1, Math.floor(Number(get("page"))) || 1);
  return { get, page, pageSize };
}

/** Case-insensitive "contains" over a row's text fields. */
export const matches = (q: string, ...fields: (string | null | undefined)[]) =>
  !q.trim() || fields.some((f) => f?.toLowerCase().includes(q.trim().toLowerCase()));

// shortcut: pages rows already in memory; fine for short lists (roles, price ranges, pages), move to SQL if one grows past a few hundred
export function paginate<T>(rows: T[], page: number, pageSize: number) {
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize };
}

const strings = (sp: SearchParams, drop: string[]) =>
  Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !drop.includes(e[0])));

/** Search box plus the page's own filter fields, with Apply and Clear. */
export function Toolbar({ label, search, searchLabel, children, clearHref }: { label: string; search: string; searchLabel: string; children?: ReactNode; clearHref: string }) {
  return (
    <form role="search" aria-label={label} className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 flex-1">
        <label htmlFor="q" className={ui.label}>
          {searchLabel}
        </label>
        <input id="q" name="q" type="search" defaultValue={search} className={ui.input} />
      </div>
      {children}
      <button type="submit" className={ui.secondary}>
        Apply
      </button>
      <Link href={clearHref} className={`${ui.link} pb-2 text-sm`}>
        Clear
      </Link>
    </form>
  );
}

/** A filter dropdown for the Toolbar. */
export function FilterSelect({ id, label, value, options }: { id: string; label: string; value: string; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={id} className={ui.label}>
        {label}
      </label>
      <select id={id} name={id} defaultValue={value} className={ui.input}>
        <option value="">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

/** "Showing 21–40 of 95", rows per page, and numbered page links. */
export function Pager({ total, page, pageSize, sp }: { total: number; page: number; pageSize: number; sp: SearchParams }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => `?${new URLSearchParams({ ...strings(sp, ["page"]), page: String(p) })}`;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const pageLink = `${ui.focus} flex h-8 min-w-8 items-center justify-center rounded-md border px-2`;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-neutral-700">
      <p aria-live="polite">
        Showing {first}–{Math.min(page * pageSize, total)} of {total}
      </p>
      <AutoForm keep={strings(sp, ["page", "rows"])} label="Rows per page" className="ml-auto flex items-center gap-2">
        <label htmlFor="rows">Rows</label>
        <select id="rows" name="rows" defaultValue={pageSize} className={`${ui.focus} rounded-md border border-neutral-300 bg-white px-2 py-1`}>
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </AutoForm>
      {pages > 1 && (
        <nav aria-label="Pages">
          <ul className="flex items-center gap-1">
            <li>
              {page > 1 ? (
                <Link href={href(page - 1)} className={`${pageLink} border-neutral-300`} aria-label="Previous page">
                  ‹
                </Link>
              ) : (
                <span className={`${pageLink} border-neutral-200 text-neutral-400`} aria-hidden="true">
                  ‹
                </span>
              )}
            </li>
            {shown.map((p, i) => (
              <li key={p} className="flex items-center gap-1">
                {i > 0 && p - shown[i - 1] > 1 && <span aria-hidden="true">…</span>}
                <Link
                  href={href(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className={`${pageLink} ${p === page ? "border-brand-deep-purple bg-brand-deep-purple text-white" : "border-neutral-300"}`}
                >
                  {p}
                </Link>
              </li>
            ))}
            <li>
              {page < pages ? (
                <Link href={href(page + 1)} className={`${pageLink} border-neutral-300`} aria-label="Next page">
                  ›
                </Link>
              ) : (
                <span className={`${pageLink} border-neutral-200 text-neutral-400`} aria-hidden="true">
                  ›
                </span>
              )}
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}

/** An "+ Add …" button that opens the add form in place (closed until clicked). */
export function AddPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className={`${ui.primary} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <span aria-hidden="true" className="mr-1 group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="mr-1 hidden group-open:inline">
          ×
        </span>
        {label}
      </summary>
      <div className={`${ui.card} mt-4`}>{children}</div>
    </details>
  );
}
