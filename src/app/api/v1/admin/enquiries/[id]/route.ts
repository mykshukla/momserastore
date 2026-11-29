import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { getEnquiry, updateEnquiry } from "@/modules/enquiries/admin";

type Ctx = RouteContext<"/api/v1/admin/enquiries/[id]">;

// GET /api/v1/admin/enquiries/{id}: one enquiry with its items and remarks.
export const GET = adminRoute("enquiries.view", async (_req, actor, ctx: Ctx) => apiOk(await getEnquiry(db, actor, Number((await ctx.params).id))));

// PATCH /api/v1/admin/enquiries/{id} (SRS 7.2): { "status"?: "contacted" | ..., "remark"?: "..." }.
export const PATCH = adminRoute("enquiries.update", async (req, actor, ctx: Ctx) => {
  const id = Number((await ctx.params).id);
  const body = await req.json().catch(() => null);
  if (!Number.isInteger(id) || !body || typeof body !== "object") return apiError(400, "invalid", 'Send { "status": ..., "remark": ... }.');
  await updateEnquiry(db, actor, id, body);
  return apiOk(await getEnquiry(db, actor, id));
});
