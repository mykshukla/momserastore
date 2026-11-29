import { db } from "@/db";
import { apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { enquiryFiltersFrom, listEnquiries } from "@/modules/enquiries/admin";

// GET /api/v1/admin/enquiries (SRS 7.2): q (enquiry number or mobile), status, from, to (YYYY-MM-DD), page.
export const GET = adminRoute("enquiries.view", async (req, actor) => {
  const params = new URL(req.url).searchParams;
  return apiOk(await listEnquiries(db, actor, enquiryFiltersFrom((k) => params.get(k))));
});
