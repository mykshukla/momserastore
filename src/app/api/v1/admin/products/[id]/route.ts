import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { updateProduct } from "@/modules/catalogue/products";

// PUT /api/v1/admin/products/{id} (SRS 7.2): replaces the product's details; status is PATCH .../status.
export const PUT = adminRoute("products.edit", async (req, actor, ctx: RouteContext<"/api/v1/admin/products/[id]">) => {
  const id = Number((await ctx.params).id);
  const body = await req.json().catch(() => null);
  if (!Number.isInteger(id) || !body || typeof body !== "object") return apiError(400, "invalid", "Send the product as a JSON object.");
  return apiOk(await updateProduct(db, actor, id, body));
});
