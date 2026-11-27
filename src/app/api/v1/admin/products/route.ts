import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { createProduct, listProducts, productFiltersFrom } from "@/modules/catalogue/products";

// GET /api/v1/admin/products (SRS 7.2): q, category, status, availability, featured=1, new=1, sort, page.
export const GET = adminRoute("products.view", async (req, actor) => {
  const params = new URL(req.url).searchParams;
  return apiOk(await listProducts(db, actor, productFiltersFrom((k) => params.get(k))));
});

// POST /api/v1/admin/products: creates a draft product. Prices are strings or numbers, e.g. "1499.50".
export const POST = adminRoute("products.edit", async (req, actor) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return apiError(400, "invalid", "Send the product as a JSON object.");
  return apiOk(await createProduct(db, actor, body), 201);
});
