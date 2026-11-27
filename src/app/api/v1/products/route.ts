import { connection } from "next/server";
import { db } from "@/db";
import { apiOk } from "@/modules/api/envelope";
import { listPublicProducts, publicFiltersFrom } from "@/modules/catalogue/public";

// GET /api/v1/products (SRS 7.2): published products only.
// Query: q, category (id, includes its subcategories), price (price range id), availability,
// featured=1, new=1, sort (newest | name | price_asc | price_desc), page.
export async function GET(req: Request) {
  await connection();
  const params = new URL(req.url).searchParams;
  return apiOk(await listPublicProducts(db, publicFiltersFrom((k) => params.get(k))));
}
