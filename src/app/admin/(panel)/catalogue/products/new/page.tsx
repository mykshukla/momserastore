import Link from "next/link";
import { createProductAction } from "../../../../catalogue-actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { ProductFields } from "../product-fields";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";

export const instant = false;

export default async function NewProductPage() {
  const actor = await requireAdmin("products.edit");
  const categories = await listCategories(db, actor);
  return (
    <div className="space-y-6">
      <Link href="/admin/catalogue/products" className={`${ui.link} text-sm`}>
        ← Products
      </Link>
      <h1 className={ui.h1}>Add product</h1>
      <section className={ui.card} aria-label="Product details">
        <ActionForm action={createProductAction} submitLabel="Save as draft" className="space-y-4">
          <ProductFields categories={categories} />
        </ActionForm>
        <p className={`${ui.hint} mt-3`}>New products start as drafts. Add images and publish on the next screen.</p>
      </section>
    </div>
  );
}
