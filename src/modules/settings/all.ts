import { z } from "zod";
import type { DbOrTx } from "@/db";
import { can } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { Permission } from "@/modules/auth/permissions";
import type { AdminActor } from "@/modules/auth/session";
import { getEnquiryRules, updateEnquiryRules } from "./enquiry-rules";
import { getBusinessDetails, getNotificationSettings, updateBusinessDetails, updateNotificationSettings } from "./notifications";
import { listPriceRanges } from "./price-ranges";
import { getSecuritySettings, updateSecuritySettings } from "./security";

// GET/PUT /api/v1/admin/settings (SRS 7.2). Each section needs its own right (D-003).

const SECTIONS = {
  business: { permission: "settings.business", read: getBusinessDetails, write: updateBusinessDetails },
  enquiryRules: { permission: "settings.enquiry_rules", read: getEnquiryRules, write: updateEnquiryRules },
  notifications: { permission: "settings.notifications", read: getNotificationSettings, write: updateNotificationSettings },
  security: { permission: "settings.security", read: getSecuritySettings, write: updateSecuritySettings },
} as const satisfies Record<string, { permission: Permission; read: unknown; write: unknown }>;

/** Every section the user may manage. Price ranges are read here and edited one by one in admin. */
export async function readSettings(db: DbOrTx, actor: AdminActor) {
  const out: Record<string, unknown> = {};
  for (const [name, s] of Object.entries(SECTIONS)) if (can(actor, s.permission)) out[name] = await s.read(db);
  if (can(actor, "settings.price_ranges")) out.priceRanges = await listPriceRanges(db, actor);
  if (Object.keys(out).length === 0) throw new AppError("forbidden", "You don't have permission to manage any settings.");
  return out;
}

const bodySchema = z.object(Object.fromEntries(Object.keys(SECTIONS).map((k) => [k, z.unknown().optional()]))).strict();

/** Saves the sections sent, together or not at all. */
export async function writeSettings(db: DbOrTx, actor: AdminActor, body: Partial<Record<keyof typeof SECTIONS, unknown>>) {
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) throw new AppError("invalid", `Send any of: ${Object.keys(SECTIONS).join(", ")}.`);
  await db.transaction(async (tx) => {
    for (const [name, value] of Object.entries(parsed.data)) {
      if (value !== undefined) await (SECTIONS[name as keyof typeof SECTIONS].write as (db: DbOrTx, a: AdminActor, v: never) => Promise<void>)(tx, actor, value as never);
    }
  });
}
