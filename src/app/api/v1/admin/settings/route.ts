import { db } from "@/db";
import { apiError, apiOk } from "@/modules/api/envelope";
import { adminRoute } from "@/modules/auth/route-guard";
import { readSettings, writeSettings } from "@/modules/settings/all";

// GET /api/v1/admin/settings (SRS 7.2): every section the user may manage. Each section checks its own right.
export const GET = adminRoute(null, async (_req, actor) => apiOk(await readSettings(db, actor)));

// PUT /api/v1/admin/settings: { business?, enquiryRules?, notifications?, security? }; saved together or not at all.
export const PUT = adminRoute(null, async (req, actor) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return apiError(400, "invalid", "Send the settings as a JSON object.");
  await writeSettings(db, actor, body);
  return apiOk(await readSettings(db, actor));
});
