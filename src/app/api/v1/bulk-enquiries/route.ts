import { after } from "next/server";
import { db } from "@/db";
import { apiError } from "@/modules/api/envelope";
import { clientIp } from "@/modules/auth/next";
import { isSameOrigin } from "@/modules/auth/route-guard";
import { submitResponse } from "@/modules/enquiries/http";
import { notifyNewEnquiry } from "@/modules/enquiries/notify";
import { submitBulkEnquiry } from "@/modules/enquiries/submit";

// POST /api/v1/bulk-enquiries (SRS 7.2, 4.5): { name, mobile, productOrCategory, quantity, eventDate?, budgetPerGift?, message?, marketingConsent? }.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError(403, "forbidden", "Cross-site request refused.");
  const body = await req.json().catch(() => null);
  const r = await submitBulkEnquiry(db, body, { ip: await clientIp() });
  if (r.ok) after(() => notifyNewEnquiry(db, r.id));
  return submitResponse(r);
}
