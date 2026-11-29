import { db } from "@/db";
import { adminRoute } from "@/modules/auth/route-guard";
import { enquiryFiltersFrom, exportEnquiriesCsv } from "@/modules/enquiries/admin";

// GET /api/v1/admin/enquiries/export: CSV of exactly the enquiries matching the same filters as the list.
export const GET = adminRoute("enquiries.export", async (req, actor) => {
  const params = new URL(req.url).searchParams;
  const csv = await exportEnquiriesCsv(db, actor, enquiryFiltersFrom((k) => params.get(k)));
  const day = new Date().toISOString().slice(0, 10);
  // The byte-order mark makes Excel read ₹ and Hindi names correctly.
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
