import Link from "next/link";
import { createCategoryAction, moveCategoryAction, setCategoryStatusAction } from "../../../catalogue-actions";
import { ActionForm } from "../../../_ui/action-form";
import { ui } from "../../../_ui/styles";
import { CategoryFields } from "./category-fields";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";

export const instant = false;

export default async function CategoriesPage() {
  const actor = await requireAdmin("categories.manage");
  const categories = await listCategories(db, actor);
  const siblings = (parentId: number | null) => categories.filter((c) => c.parentId === parentId);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Categories</h1>

      <section className={`${ui.card} overflow-x-auto`} aria-labelledby="all">
        <h2 id="all" className={ui.h2}>
          All categories
        </h2>
        <p className="mt-1 text-sm text-neutral-700">
          The site shows them in this order. A hidden category also hides all its products and subcategories.
        </p>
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
          </tbody>
        </table>
      </section>

      <section className={ui.card} aria-labelledby="new">
        <h2 id="new" className={ui.h2}>
          New category
        </h2>
        <ActionForm action={createCategoryAction} submitLabel="Create category" resetOnSuccess className="mt-4 space-y-4">
          <CategoryFields parents={siblings(null)} />
        </ActionForm>
      </section>
    </div>
  );
}
