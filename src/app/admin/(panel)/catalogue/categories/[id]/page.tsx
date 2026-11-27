import Link from "next/link";
import { notFound } from "next/navigation";
import { updateCategoryAction } from "../../../../catalogue-actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { CategoryFields } from "../category-fields";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";

export const instant = false;

export default async function EditCategoryPage({ params }: PageProps<"/admin/catalogue/categories/[id]">) {
  const actor = await requireAdmin("categories.manage");
  const id = Number((await params).id);
  const all = await listCategories(db, actor);
  const c = all.find((x) => x.id === id);
  if (!c) notFound();
  const hasChildren = all.some((x) => x.parentId === id);
  // A category with subcategories must stay on top (D-007), so it is offered no parents.
  const parents = hasChildren ? [] : all.filter((x) => x.parentId === null && x.id !== id);

  return (
    <div className="space-y-6">
      <Link href="/admin/catalogue/categories" className={`${ui.link} text-sm`}>
        ← Categories
      </Link>
      <h1 className={ui.h1}>{c.name}</h1>
      <section className={ui.card} aria-label="Edit category">
        <ActionForm action={updateCategoryAction.bind(null, c.id)} submitLabel="Save category" className="space-y-4">
          <CategoryFields parents={parents} c={c} />
        </ActionForm>
        {hasChildren && <p className={`${ui.hint} mt-3`}>This category has subcategories, so it stays a top category.</p>}
      </section>
    </div>
  );
}
