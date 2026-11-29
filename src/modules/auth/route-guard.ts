import { db, type DbOrTx } from "@/db";
import { apiError } from "@/modules/api/envelope";
import { publicDataChanged } from "@/modules/api/public-cache";
import { can } from "./access";
import { AppError, type AppErrorCode } from "./errors";
import type { Permission } from "./permissions";
import { getSessionUser, SESSION_COOKIE, type AdminActor } from "./session";

const STATUS: Record<AppErrorCode, number> = { unauthenticated: 401, forbidden: 403, not_found: 404, invalid: 400, conflict: 409 };

function readCookie(header: string | null, name: string) {
  for (const part of header?.split(";") ?? []) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

// Browsers always send Origin on cross-site writes; a mismatch means another site is posting (CSRF).
export function isSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The one guard for admin API routes: login, temporary password, permission, same origin. */
export async function handleAdminRequest(
  database: DbOrTx,
  req: Request,
  permission: Permission | null,
  handler: (actor: AdminActor) => Promise<Response>,
): Promise<Response> {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && !isSameOrigin(req)) {
    return apiError(403, "forbidden", "Cross-site request refused.");
  }
  const token = readCookie(req.headers.get("cookie"), SESSION_COOKIE);
  const actor = token ? await getSessionUser(database, token) : null;
  if (!actor) return apiError(401, "unauthenticated", "Log in first.");
  if (actor.mustChangePassword) return apiError(403, "password_change_required", "Change your temporary password first.");
  if (permission && !can(actor, permission)) return apiError(403, "forbidden", "You don't have permission to do this.");
  try {
    return await handler(actor);
  } catch (e) {
    if (e instanceof AppError) return apiError(STATUS[e.code], e.code, e.message);
    throw e;
  }
}

/** Wrap every admin route handler: `export const GET = adminRoute("products.view", async (req, actor) => ...)`. */
export function adminRoute<Ctx>(
  permission: Permission | null,
  handler: (req: Request, actor: AdminActor, ctx: Ctx) => Promise<Response>,
) {
  return async (req: Request, ctx: Ctx) => {
    const res = await handleAdminRequest(db, req, permission, (actor) => handler(req, actor, ctx));
    if (req.method !== "GET" && res.ok) publicDataChanged(); // a change through the API refreshes the public site too
    return res;
  };
}
