import Link from "next/link";
import { createCategoryAction, moveCategoryAction, setCategoryStatusAction } from "../../../catalogue-actions";
import { ActionForm } from "../../../_ui/action-form";
import { AddPanel, FilterSelect, listParams, matches, paginate, Pager, Toolbar } from "../../../_ui/data-table";
import { ui } from "../../../_ui/styles";
import { CategoryFields } from "./category-fields";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";

export const instant = false;

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/catalogue/categories">) {
  const actor = await requireAdmin("categories.manage");
  const sp = await searchParams;
  const { get, page, pageSize } = listParams(sp, 100); // the ordering screen: keep them on one page
  const all = await listCategories(db, actor);
  const siblings = (parentId: number | null) => all.filter((c) => c.parentId === parentId);
  const shown = all.filter((c) => matches(get("q"), c.name) && (!get("status") || c.status === get("status")));
  const { rows: categories, total } = paginate(shown, page, pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className={ui.h1}>Categories</h1>
        <AddPanel label="Add category">
        <ActionForm action={createCategoryAction} submitLabel="Create category" resetOnSuccess className="space-y-4">
          <CategoryFields parents={siblings(null)} />
        </ActionForm>
        </AddPanel>
      </div>

      <section className={`${ui.card} overflow-x-auto`} aria-labelledby="all">
        <h2 id="all" className={ui.h2}>
          All categories
        </h2>
        <p className="mt-1 text-sm text-neutral-700">
          The site shows them in this order. A hidden category also hides all its products and subcategories.
        </p>
        <div className="mt-3">
          <Toolbar label="Search and filter categories" search={get("q")} searchLabel="Search categories" clearHref="/admin/catalogue/categories">
            <FilterSelect
              id="status"
              label="On site"
              value={get("status")}
              options={[
                ["active", "Shown"],
                ["inactive", "Hidden"],
              ]}
            />
          </Toolbar>
        </div>
        <table className={`${ui.table} mt-3`}>
          <thead>
            <tr>
              <th className={ui.th}>Category</th>
              <th className={ui.th}>Products</th>
              <th className={ui.th}>On site</th>
              <th className={ui.th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => {
              const group = siblings(c.parentId);
              const i = group.findIndex((s) => s.id === c.id);
              return (
                <tr key={c.id}>
                  <td className={`${ui.td} ${c.parentId ? "pl-8" : "font-medium"}`}>
                    {c.parentId && <span aria-hidden="true">↳ </span>}
                    <Link href={`/admin/catalogue/categories/${c.id}`} className={ui.link}>
                      {c.name}
                    </Link>
                    {c.parentId && <span className="sr-only"> (subcategory)</span>}
                  </td>
                  <td className={ui.td}>{c.products}</td>
                  <td className={ui.td}>{c.status === "active" ? "Shown" : "Hidden"}</td>
                  <td className={`${ui.td} flex flex-wrap gap-2`}>
                    {i > 0 && <ActionForm action={moveCategoryAction.bind(null, c.id, "up")} submitLabel="Move up" variant="secondary" />}
                    {i < group.length - 1 && (
                      <ActionForm action={moveCategoryAction.bind(null, c.id, "down")} submitLabel="Move down" variant="secondary" />
                    )}
                    {c.status === "active" ? (
                      <ActionForm
                        action={setCategoryStatusAction.bind(null, c.id, "inactive")}
                        submitLabel="Hide"
                        variant="danger"
                        confirmText={`Hide "${c.name}"? Its products and subcategories will also disappear from the site.`}
                      />
                    ) : (
                      <ActionForm action={setCategoryStatusAction.bind(null, c.id, "active")} submitLabel="Show" variant="secondary" />
                    )}
                  </td>
                </tr>
              );
            })}
            {categories.length === 0 && (
              <tr>
                <td colSpan={4} className={`${ui.td} text-neutral-600`}>
                  No categories match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <Pager total={total} page={page} pageSize={pageSize} sp={sp} />
      </section>

    </div>
  );
}
