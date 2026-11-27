import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { isSameOrigin } from "@/modules/auth/route-guard";
import { validateEnquiryList } from "@/modules/enquiries/validate";

// POST /api/v1/enquiry-list/check: prices and checks an Enquiry List without saving anything.
// Body: { "lines": [{ "productId": 1, "variantId": null, "quantity": 5 }] }. Any price or total
// sent is ignored. Always 200 with { ok, lines, total, rules, errors } so the page can show every problem.
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError(403, "forbidden", "Cross-site request refused.");
  const body = (await req.json().catch(() => null)) as { lines?: unknown } | null;
  return apiOk(await validateEnquiryList(db, body?.lines));
}
