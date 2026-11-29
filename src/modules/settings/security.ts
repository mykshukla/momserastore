import { z } from "zod";
import type { DbOrTx } from "@/db";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";
import { readKeys, writeKeys } from "./store";

const KEYS = {
  sessionHours: "security.session_hours",
  maxFailedAttempts: "security.max_failed_attempts",
  lockoutMinutes: "security.lockout_minutes",
  enquiryLimit: "security.enquiry_limit",
} as const;

export type SecuritySettings = Record<keyof typeof KEYS, number>;

/** Read on every login, session and enquiry, so a change applies at once. */
export async function getSecuritySettings(db: DbOrTx): Promise<SecuritySettings> {
  const get = await readKeys(db, Object.values(KEYS));
  return Object.fromEntries(Object.entries(KEYS).map(([field, key]) => [field, Number(get(key))])) as SecuritySettings;
}

const whole = (label: string, min: number, max: number) =>
  z.coerce.number({ error: `${label}: enter a whole number.` }).int(`${label}: enter a whole number.`).min(min, `${label}: ${min} to ${max}.`).max(max, `${label}: ${min} to ${max}.`);

// Ranges keep the panel usable and safe: e.g. 1 failed attempt would lock out a typo.
const securitySchema = z.object({
  sessionHours: whole("Stay logged in for (hours)", 1, 168),
  maxFailedAttempts: whole("Failed logins before lockout", 3, 20),
  lockoutMinutes: whole("Lockout length (minutes)", 5, 1440),
  enquiryLimit: whole("Enquiries per connection per 10 minutes", 1, 1000),
});

export async function updateSecuritySettings(db: DbOrTx, actor: AdminActor, input: z.input<typeof securitySchema>) {
  assertCan(actor, "settings.security");
  const data = parse(securitySchema, input);
  const before = await getSecuritySettings(db);
  await writeKeys(db, actor, Object.fromEntries(Object.entries(KEYS).map(([field, key]) => [key, data[field as keyof typeof KEYS]])));
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.security", entityType: "settings", entityId: "security", before, after: data });
}
