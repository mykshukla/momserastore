"use server";

import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { createCategory, moveCategory, setCategoryStatus, updateCategory } from "@/modules/catalogue/categories";
import { addProductImage, deleteProductImage, moveProductImage, updateProductImageAlt } from "@/modules/catalogue/product-images";
import {
  addVariant,
  createProduct,
  deleteVariant,
  setProductStatus,
  setVariantStatus,
  updateProduct,
  type ProductInput,
  type ProductStatus,
} from "@/modules/catalogue/products";
import { getStorage } from "@/modules/media/storage";
import { run, text, type ActionState } from "./action-helpers";

// Thin layer: login is checked here, the specific permission inside each module function.

// ---------- Categories ----------

const categoryInput = (fd: FormData) => ({
  name: text(fd, "name"),
  slug: text(fd, "slug"),
  parentId: text(fd, "parentId"),
  description: text(fd, "description"),
  specifications: text(fd, "specifications"),
});

export async function createCategoryAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const c = await createCategory(db, actor, categoryInput(fd));
    return { notice: `Category ${c.name} created.` };
  });
}

export async function updateCategoryAction(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updateCategory(db, actor, id, categoryInput(fd)));
}

export async function setCategoryStatusAction(id: number, status: "active" | "inactive"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await setCategoryStatus(db, actor, id, status);
    return { notice: status === "active" ? "Category shown on the site." : "Category and its products hidden from the site." };
  });
}

export async function moveCategoryAction(id: number, direction: "up" | "down"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await moveCategory(db, actor, id, direction);
    return {};
  });
}

// ---------- Products ----------

const productInput = (fd: FormData) => ({
  name: text(fd, "name"),
  sku: text(fd, "sku"),
  slug: text(fd, "slug"),
  description: text(fd, "description"),
  specifications: text(fd, "specifications"),
  sellingPrice: text(fd, "sellingPrice"),
  mrp: text(fd, "mrp"),
  minimumQuantity: text(fd, "minimumQuantity"),
  categoryId: text(fd, "categoryId"),
  availabilityStatus: text(fd, "availabilityStatus") as ProductInput["availabilityStatus"],
  isFeatured: fd.get("isFeatured") === "on",
  isNew: fd.get("isNew") === "on",
});

export async function createProductAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  let id = 0;
  const result = await run(async () => {
    id = (await createProduct(db, actor, productInput(fd))).id;
  });
  if (result.error) return result;
  redirect(`/admin/catalogue/products/${id}?created=1`);
}

export async function updateProductAction(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateProduct(db, actor, id, productInput(fd));
  });
}

const STATUS_NOTICE: Record<ProductStatus, string> = {
  published: "Published: the product is now on the site.",
  draft: "Moved to draft: hidden from the site.",
  inactive: "Deactivated: hidden from the site.",
};

export async function setProductStatusAction(id: number, status: ProductStatus): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await setProductStatus(db, actor, id, status);
    return { notice: STATUS_NOTICE[status] };
  });
}

// ---------- Images ----------

export async function addProductImageAction(productId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image to upload." };
  return run(async () => {
    const bytes = Buffer.from(await file.arrayBuffer());
    await addProductImage(db, getStorage(), actor, productId, { name: file.name, type: file.type, size: file.size, bytes }, text(fd, "altText"));
    return { notice: "Image added." };
  });
}

export async function updateProductImageAltAction(imageId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updateProductImageAlt(db, actor, imageId, text(fd, "altText")));
}

export async function moveProductImageAction(imageId: number, direction: "up" | "down"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await moveProductImage(db, actor, imageId, direction);
    return {};
  });
}

export async function deleteProductImageAction(imageId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await deleteProductImage(db, getStorage(), actor, imageId);
    return { notice: "Image deleted." };
  });
}

// ---------- Variants ----------

export async function addVariantAction(productId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await addVariant(db, actor, productId, {
      variantName: text(fd, "variantName"),
      variantValue: text(fd, "variantValue"),
      additionalPrice: text(fd, "additionalPrice"),
    });
    return { notice: "Variant added." };
  });
}

export async function setVariantStatusAction(variantId: number, status: "active" | "inactive"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await setVariantStatus(db, actor, variantId, status);
    return {};
  });
}

export async function deleteVariantAction(variantId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await deleteVariant(db, actor, variantId);
    return { notice: "Variant deleted." };
  });
}
