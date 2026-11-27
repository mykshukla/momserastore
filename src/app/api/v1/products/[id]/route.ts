import { connection } from "next/server";
import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { getPublicProduct } from "@/modules/catalogue/public";

// GET /api/v1/products/{id} (SRS 7.2): a published product, or 404 for anything else.
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/products/[id]">) {
  await connection();
  const id = Number((await ctx.params).id);
  const p = Number.isInteger(id) && id > 0 ? await getPublicProduct(db, { id }) : null;
  return p ? apiOk(p) : apiError(404, "not_found", "Product not found.");
}
