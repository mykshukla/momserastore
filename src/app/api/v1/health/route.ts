import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";

// GET /api/v1/health: the hosting's health check. 200 only when the database answers.
export async function GET() {
  await connection();
  try {
    await db.execute(sql`select 1`);
    return apiOk({ status: "ok" });
  } catch {
    return apiError(503, "unavailable", "Database not reachable.");
  }
}
