import { z } from "zod";
import type { DbOrTx } from "@/db";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";
import { parseIndianMobile } from "@/modules/enquiries/mobile";
import { readKeys as read, writeKeys as write } from "./store";

// Settings that are not secrets. The mail server login stays in environment variables (SMTP_URL).

// ---------- Settings › Notifications ----------

export async function getNotificationSettings(db: DbOrTx) {
  const get = await read(db, ["notify.alert_email"]);
  return { alertEmail: (get("notify.alert_email") as string | null) || null };
}

const notificationSchema = z.object({
  alertEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => s === "" || z.email().safeParse(s).success, "Enter a valid email address, or leave it blank to switch alerts off.")
    .transform((s) => s || null),
});

export async function updateNotificationSettings(db: DbOrTx, actor: AdminActor, input: z.input<typeof notificationSchema>) {
  assertCan(actor, "settings.notifications");
  const data = parse(notificationSchema, input);
  const before = await getNotificationSettings(db);
  await write(db, actor, { "notify.alert_email": data.alertEmail });
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.notifications", entityType: "settings", entityId: "notifications", before, after: data });
}

// ---------- Settings › Business details (SRS 6.4: WhatsApp, phone, email; shown in the header and footer) ----------

const BUSINESS = { whatsapp: "business.whatsapp", phone: "business.phone", email: "business.email", address: "business.address" } as const;

export async function getBusinessDetails(db: DbOrTx) {
  const get = await read(db, Object.values(BUSINESS));
  const str = (k: string) => (get(k) as string | null) || null;
  return { whatsapp: str(BUSINESS.whatsapp), phone: str(BUSINESS.phone), email: str(BUSINESS.email), address: str(BUSINESS.address) };
}

const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}: up to ${max} characters.`)
    .nullish()
    .transform((s) => s || null);

export const businessSchema = z.object({
  whatsapp: z
    .string()
    .nullish()
    .transform((s) => (s?.trim() ? parseIndianMobile(s) : ""))
    .refine((s) => s !== null, "Enter the store's WhatsApp number as a 10-digit Indian mobile number, or leave it blank.")
    .transform((s) => s || null),
  phone: optional(30, "Phone").refine((s) => !s || /^\+?[\d\s()-]{6,}$/.test(s), "Enter a phone number with digits, spaces or dashes."),
  email: optional(200, "Email")
    .transform((s) => s?.toLowerCase() ?? null)
    .refine((s) => !s || z.email().safeParse(s).success, "Enter a valid business email, or leave it blank."),
  address: optional(300, "Address"),
});

export async function updateBusinessDetails(db: DbOrTx, actor: AdminActor, input: z.input<typeof businessSchema>) {
  assertCan(actor, "settings.business");
  const data = parse(businessSchema, input);
  const before = await getBusinessDetails(db);
  await write(db, actor, Object.fromEntries(Object.entries(BUSINESS).map(([field, key]) => [key, data[field as keyof typeof BUSINESS]])));
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.business", entityType: "settings", entityId: "business", before, after: data });
}
