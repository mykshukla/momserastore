import { connection } from "next/server";
import { db } from "@/db";
import { apiOk } from "@/modules/api/envelope";
import { listPublicPriceRanges } from "@/modules/catalogue/public";

// GET /api/v1/price-ranges (SRS 7.2): active ranges; maxPrice null means no upper limit.
export async function GET() {
  await connection();
  return apiOk(await listPublicPriceRanges(db));
}
