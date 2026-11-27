import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addProductImageAction,
  addVariantAction,
  deleteProductImageAction,
  deleteVariantAction,
  moveProductImageAction,
  setProductStatusAction,
  setVariantStatusAction,
  updateProductAction,
  updateProductImageAltAction,
} from "../../../../catalogue-actions";
import { ActionForm } from "../../../../_ui/action-form";
import { ui } from "../../../../_ui/styles";
import { rupees, StatusBadge } from "../../_shared";
import { ProductFields } from "../product-fields";
import { db } from "@/db";
import { can } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import { requireAdmin } from "@/modules/auth/next";
import { listCategories } from "@/modules/catalogue/categories";
import { getProduct } from "@/modules/catalogue/products";
import { ACCEPTED_IMAGE_TYPES } from "@/modules/media/images";

export const instant = false;

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/catalogue/products/[id]">) {
  const actor = await requireAdmin("products.edit");
  const id = Number((await params).id);
  const p = await getProduct(db, actor, id).catch((e) => {
    if (e instanceof AppError && e.code === "not_found") notFound();
    throw e;
  });
  const categories = await listCategories(db, actor);
  const created = (await searchParams).created === "1";
  const canPublish = can(actor, "products.publish");

  return (
    <div className="space-y-6">
      <Link href="/admin/catalogue/products" className={`${ui.link} text-sm`}>
        ← Products
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={ui.h1}>{p.name}</h1>
        <StatusBadge status={p.productStatus} />
      </div>
      {created && <p className="text-sm text-green-800">Product saved as a draft. Add images, then publish it.</p>}

      <section className={ui.card} aria-labelledby="status">
        <h2 id="status" className={ui.h2}>
          Publication
        </h2>
        <p className="mt-1 text-sm text-neutral-700">
          Only published products appear on the website. Draft and inactive products stay hidden.
        </p>
        <p className="mt-2 text-sm" aria-live="polite">
          Status now: <StatusBadge status={p.productStatus} />
        </p>
        {canPublish ? (
          <div className="mt-3 flex flex-wrap gap-3">
            {p.productStatus !== "published" && <ActionForm action={setProductStatusAction.bind(null, p.id, "published")} submitLabel="Publish" />}
            {p.productStatus !== "draft" && (
              <ActionForm action={setProductStatusAction.bind(null, p.id, "draft")} submitLabel="Move to draft" variant="secondary" />
            )}
            {p.productStatus !== "inactive" && (
              <ActionForm
                action={setProductStatusAction.bind(null, p.id, "inactive")}
                submitLabel="Deactivate"
                variant="danger"
                confirmText={`Deactivate "${p.name}"? It will be hidden from the website.`}
              />
            )}
          </div>
        ) : (
          <p className={`${ui.hint} mt-2`}>Someone with the &quot;Publish or deactivate products&quot; right can change this.</p>
        )}
      </section>

      <section className={ui.card} aria-labelledby="details">
        <h2 id="details" className={ui.h2}>
          Details
        </h2>
        <ActionForm action={updateProductAction.bind(null, p.id)} submitLabel="Save details" className="mt-4 space-y-4">
          <ProductFields categories={categories} p={p} />
        </ActionForm>
      </section>

      <section className={ui.card} aria-labelledby="images">
        <h2 id="images" className={ui.h2}>
          Images
        </h2>
        <p className="mt-1 text-sm text-neutral-700">The first image is the main one. JPG, PNG or WebP, up to 5 MB each.</p>
        <ul className="mt-4 space-y-4">
          {p.images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-3 border-b border-neutral-100 pb-4 sm:flex-row sm:items-start">
              <Image
                src={`/media/${img.imagePath}`}
                alt={img.altText}
                width={120}
                height={120}
                unoptimized
                className="size-28 rounded-md object-cover"
              />
              <div className="flex-1 space-y-2">
                <ActionForm
                  action={updateProductImageAltAction.bind(null, img.id)}
                  submitLabel="Save text"
                  variant="secondary"
                  className="flex flex-wrap items-end gap-2"
                >
                  <div className="min-w-56 flex-1">
                    <label htmlFor={`alt-${img.id}`} className={ui.label}>
                      Image {i + 1} description (alt text)
                    </label>
                    <input id={`alt-${img.id}`} name="altText" required maxLength={200} defaultValue={img.altText} className={ui.input} />
                  </div>
                </ActionForm>
                <div className="flex flex-wrap gap-2">
                  {i > 0 && (
                    <ActionForm action={moveProductImageAction.bind(null, img.id, "up")} submitLabel="Move earlier" variant="secondary" />
                  )}
                  {i < p.images.length - 1 && (
                    <ActionForm action={moveProductImageAction.bind(null, img.id, "down")} submitLabel="Move later" variant="secondary" />
                  )}
                  <ActionForm
                    action={deleteProductImageAction.bind(null, img.id)}
                    submitLabel="Delete image"
                    variant="danger"
                    confirmText="Delete this image?"
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <ActionForm
          action={addProductImageAction.bind(null, p.id)}
          submitLabel="Upload image"
          resetOnSuccess
          className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-end"
        >
          <div>
            <label htmlFor="image" className={ui.label}>
              New image
            </label>
            <input id="image" name="image" type="file" required accept={ACCEPTED_IMAGE_TYPES} className={ui.input} />
          </div>
          <div>
            <label htmlFor="altText" className={ui.label}>
              Describe the image (alt text)
            </label>
            <input id="altText" name="altText" required maxLength={200} placeholder="e.g. Red steel bottle, side view" className={ui.input} />
          </div>
        </ActionForm>
      </section>

      <section className={ui.card} aria-labelledby="variants">
        <h2 id="variants" className={ui.h2}>
          Variants (optional)
        </h2>
        <p className="mt-1 text-sm text-neutral-700">Colour, size, pack and so on. The extra price is added to the selling price.</p>
        {p.variants.length > 0 && (
          <table className={`${ui.table} mt-3`}>
            <thead>
              <tr>
                <th className={ui.th}>Type</th>
                <th className={ui.th}>Value</th>
                <th className={ui.th}>Extra price</th>
                <th className={ui.th}>Status</th>
                <th className={ui.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {p.variants.map((v) => (
                <tr key={v.id}>
                  <td className={ui.td}>{v.variantName}</td>
                  <td className={ui.td}>{v.variantValue}</td>
                  <td className={ui.td}>{v.additionalPrice ? `+ ${rupees(v.additionalPrice)}` : "—"}</td>
                  <td className={ui.td}>{v.status === "active" ? "Shown" : "Hidden"}</td>
                  <td className={`${ui.td} flex flex-wrap gap-2`}>
                    <ActionForm
                      action={setVariantStatusAction.bind(null, v.id, v.status === "active" ? "inactive" : "active")}
                      submitLabel={v.status === "active" ? "Hide" : "Show"}
                      variant="secondary"
                    />
                    <ActionForm
                      action={deleteVariantAction.bind(null, v.id)}
                      submitLabel="Delete"
                      variant="danger"
                      confirmText={`Delete the variant ${v.variantName}: ${v.variantValue}?`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <ActionForm
          action={addVariantAction.bind(null, p.id)}
          submitLabel="Add variant"
          variant="secondary"
          resetOnSuccess
          className="mt-4 grid gap-4 sm:grid-cols-4 sm:items-end"
        >
          <div>
            <label htmlFor="variantName" className={ui.label}>
              Type
            </label>
            <input id="variantName" name="variantName" required maxLength={50} placeholder="Colour" className={ui.input} />
          </div>
          <div>
            <label htmlFor="variantValue" className={ui.label}>
              Value
            </label>
            <input id="variantValue" name="variantValue" required maxLength={100} placeholder="Red" className={ui.input} />
          </div>
          <div>
            <label htmlFor="additionalPrice" className={ui.label}>
              Extra price (₹, optional)
            </label>
            <input id="additionalPrice" name="additionalPrice" inputMode="decimal" className={ui.input} />
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
