import { z } from "zod";
import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { login } from "@/modules/auth/login";
import { clientIp, setSessionCookie } from "@/modules/auth/next";
import { isSameOrigin } from "@/modules/auth/route-guard";

const body = z.object({ username: z.string().max(100), password: z.string().max(200) });

// POST /api/v1/admin/login (SRS 7.2). Rate limited inside login().
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError(403, "forbidden", "Cross-site request refused.");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "invalid", "Send JSON with username and password.");
  const result = await login(db, { ...parsed.data, ip: await clientIp() });
  if (!result.ok) {
    return result.reason === "rate_limited"
      ? apiError(429, "rate_limited", "Too many failed attempts. Wait 15 minutes and try again.")
      : apiError(401, "invalid_credentials", "Wrong username or password.");
  }
  await setSessionCookie(result.token, result.sessionHours);
  return apiOk({ mustChangePassword: result.mustChangePassword });
}
