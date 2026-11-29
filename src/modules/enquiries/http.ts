import { apiError, apiOk } from "@/modules/api/envelope";
import type { SubmitResult } from "./submit";

const STATUS = { invalid: 400, rules: 422, rate_limited: 429 } as const;

/** Turns a submit result into the API envelope. 422 carries every rule problem in `errors`. */
export function submitResponse(r: SubmitResult) {
  if (r.ok) return apiOk({ enquiryNumber: r.enquiryNumber }, 201);
  return r.errors
    ? Response.json({ ok: false, error: { code: r.code, message: r.message, errors: r.errors } }, { status: STATUS[r.code] })
    : apiError(STATUS[r.code], r.code, r.message);
}
