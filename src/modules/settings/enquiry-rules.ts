import { inArray } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { availabilityStatus, businessSetting } from "@/db/schema";
import { SETTINGS } from "@/db/seed";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";
import { flag, money, parse, toPaise } from "@/modules/catalogue/input";
import type { Availability } from "@/modules/catalogue/products";

const KEYS = { movAmount: "mov.amount", movEnabled: "mov.enabled", blockedAvailability: "enquiry.blocked_availability" } as const;

export type EnquiryRules = { movAmount: string; movEnabled: boolean; blockedAvailability: Availability[] };

/** Read fresh on every call, so a change in admin applies to the next enquiry (SRS 2.1). */
export async function getEnquiryRules(db: DbOrTx): Promise<EnquiryRules> {
  const rows = await db.select().from(businessSetting).where(inArray(businessSetting.key, Object.values(KEYS)));
  // A missing row falls back to the seed value (the seed is the one place defaults live).
  const get = (key: string) => (rows.find((r) => r.key === key)?.value ?? SETTINGS[key]) as unknown;
  return {
    movAmount: String(get(KEYS.movAmount)),
    movEnabled: get(KEYS.movEnabled) === true,
    blockedAvailability: (get(KEYS.blockedAvailability) as Availability[]).filter((a) => availabilityStatus.enumValues.includes(a)),
  };
}

const rulesSchema = z.object({
  movAmount: money("Minimum order value").refine((m) => toPaise(m) >= 100, "Minimum order value must be at least ₹1. Switch it off instead of setting 0."),
  movEnabled: flag,
  blockedAvailability: z
    .array(z.enum(availabilityStatus.enumValues, { error: "Unknown availability status." }))
    .transform((a) => [...new Set(a)].sort()),
});

export async function updateEnquiryRules(db: DbOrTx, actor: AdminActor, input: z.input<typeof rulesSchema>) {
  assertCan(actor, "settings.enquiry_rules");
  const data = parse(rulesSchema, input);
  const before = await getEnquiryRules(db);
  for (const [field, key] of Object.entries(KEYS)) {
    const value = data[field as keyof typeof KEYS];
    await db
      .insert(businessSetting)
      .values({ key, value, updatedBy: actor.id })
      .onConflictDoUpdate({ target: businessSetting.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
  }
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.enquiry_rules", entityType: "settings", entityId: "enquiry_rules", before, after: data });
}
