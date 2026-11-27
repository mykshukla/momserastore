import { connection } from "next/server";
import { db } from "@/db";
import { apiOk } from "@/modules/api/envelope";
import { listPublicCategories } from "@/modules/catalogue/public";

// GET /api/v1/categories (SRS 7.2): shown categories, each with its shown subcategories.
export async function GET() {
  await connection(); // read the database on each request, never at build time
  return apiOk(await listPublicCategories(db));
}
