import { after } from "next/server";
import { db } from "@/db";
import { apiError } from "@/modules/api/envelope";
import { clientIp } from "@/modules/auth/next";
import { isSameOrigin } from "@/modules/auth/route-guard";
import { submitResponse } from "@/modules/enquiries/http";
import { notifyNewEnquiry } from "@/modules/enquiries/notify";
import { submitEnquiry } from "@/modules/enquiries/submit";

// POST /api/v1/enquiries (SRS 7.2): { name, mobile, email?, message?, marketingConsent?, lines: [{ productId, variantId?, quantity }] }.
// Prices and totals are never read from the body. Rate limited per IP; `website` is a honeypot.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError(403, "forbidden", "Cross-site request refused.");
  const body = await req.json().catch(() => null);
  const r = await submitEnquiry(db, body, { ip: await clientIp() });
  if (r.ok) after(() => notifyNewEnquiry(db, r.id)); // the alert never delays or undoes the saved enquiry
  return submitResponse(r);
}
