import { asc, eq, max } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { product, productImage } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { processImage, type Upload } from "@/modules/media/images";
import type { Storage } from "@/modules/media/storage";
import { moved } from "./input";

function cleanAlt(alt: string) {
  const a = alt.trim();
  if (a.length < 1 || a.length > 200) throw new AppError("invalid", "Describe the image in 1 to 200 characters (alt text).");
  return a;
}

async function loadImage(db: DbOrTx, imageId: number) {
  const [img] = await db.select().from(productImage).where(eq(productImage.id, imageId));
  if (!img) throw new AppError("not_found", "Image not found.");
  return img;
}

export async function addProductImage(db: DbOrTx, storage: Storage, actor: AdminActor, productId: number, file: Upload, alt: string) {
  assertCan(actor, "products.edit");
  const altText = cleanAlt(alt);
  const [p] = await db.select({ id: product.id }).from(product).where(eq(product.id, productId));
  if (!p) throw new AppError("not_found", "Product not found.");
  const image = await processImage(file);
  const key = await storage.put("products", image.bytes, image.extension);
  try {
    const [{ m }] = await db.select({ m: max(productImage.displayOrder) }).from(productImage).where(eq(productImage.productId, productId));
    const [row] = await db
      .insert(productImage)
      .values({ productId, imagePath: key, altText, displayOrder: (m ?? 0) + 1 })
      .returning();
    await writeAudit(db, { actorAdminId: actor.id, action: "product.image_add", entityType: "product", entityId: productId, after: { altText } });
    return row;
  } catch (e) {
    await storage.delete(key); // no orphan file when the row could not be saved
    throw e;
  }
}

export async function updateProductImageAlt(db: DbOrTx, actor: AdminActor, imageId: number, alt: string) {
  assertCan(actor, "products.edit");
  const img = await loadImage(db, imageId);
  const altText = cleanAlt(alt);
  await db.update(productImage).set({ altText }).where(eq(productImage.id, imageId));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "product.image_alt",
    entityType: "product",
    entityId: img.productId,
    before: { altText: img.altText },
    after: { altText },
  });
}

/** Moves an image one place earlier or later. The first image is the main one. */
export async function moveProductImage(db: DbOrTx, actor: AdminActor, imageId: number, direction: "up" | "down") {
  assertCan(actor, "products.edit");
  return db.transaction(async (tx) => {
    const img = await loadImage(tx, imageId);
    const all = await tx
      .select({ id: productImage.id })
      .from(productImage)
      .where(eq(productImage.productId, img.productId))
      .orderBy(asc(productImage.displayOrder), asc(productImage.id));
    const order = moved(
      all.map((i) => i.id),
      imageId,
      direction,
    );
    if (!order) return;
    for (const [i, id] of order.entries()) await tx.update(productImage).set({ displayOrder: i + 1 }).where(eq(productImage.id, id));
    await writeAudit(tx, { actorAdminId: actor.id, action: "product.image_reorder", entityType: "product", entityId: img.productId });
  });
}

export async function deleteProductImage(db: DbOrTx, storage: Storage, actor: AdminActor, imageId: number) {
  assertCan(actor, "products.edit");
  const img = await loadImage(db, imageId);
  await db.delete(productImage).where(eq(productImage.id, imageId));
  await writeAudit(db, {
    actorAdminId: actor.id,
    action: "product.image_delete",
    entityType: "product",
    entityId: img.productId,
    before: { altText: img.altText },
  });
  await storage.delete(img.imagePath);
}
