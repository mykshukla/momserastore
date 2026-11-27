import { z } from "zod";
import { db } from "@/db";
import { productStatus } from "@/db/schema";
import { apiError, apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { setProductStatus } from "@/modules/catalogue/products";

const body = z.object({ status: z.enum(productStatus.enumValues) });

// PATCH /api/v1/admin/products/{id}/status (SRS 7.2): { "status": "published" | "draft" | "inactive" }.
export const PATCH = adminRoute("products.publish", async (req, actor, ctx: RouteContext<"/api/v1/admin/products/[id]/status">) => {
  const id = Number((await ctx.params).id);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !parsed.success) return apiError(400, "invalid", 'Send { "status": "published" | "draft" | "inactive" }.');
  return apiOk(await setProductStatus(db, actor, id, parsed.data.status));
});
