import { inArray } from "drizzle-orm";
import { z } from "zod";
import type { DbOrTx } from "@/db";
import { businessSetting } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";
import { parseIndianMobile } from "@/modules/enquiries/mobile";

// Settings that are not secrets. The mail server login stays in environment variables (SMTP_URL).

async function read(db: DbOrTx, keys: string[]) {
  const rows = await db.select().from(businessSetting).where(inArray(businessSetting.key, keys));
  return (key: string) => rows.find((r) => r.key === key)?.value ?? null;
}

async function write(db: DbOrTx, actor: AdminActor, values: Record<string, unknown>) {
  for (const [key, value] of Object.entries(values)) {
    await db
      .insert(businessSetting)
      .values({ key, value, updatedBy: actor.id })
      .onConflictDoUpdate({ target: businessSetting.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
  }
}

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

// ---------- Settings › Business details (WhatsApp number now; the rest in S3.1) ----------

export async function getBusinessDetails(db: DbOrTx) {
  const get = await read(db, ["business.whatsapp"]);
  return { whatsapp: (get("business.whatsapp") as string | null) || null };
}

const businessSchema = z.object({
  whatsapp: z
    .string()
    .transform((s) => (s.trim() ? parseIndianMobile(s) : ""))
    .refine((s) => s !== null, "Enter the store's WhatsApp number as a 10-digit Indian mobile number, or leave it blank.")
    .transform((s) => s || null),
});

export async function updateBusinessDetails(db: DbOrTx, actor: AdminActor, input: z.input<typeof businessSchema>) {
  assertCan(actor, "settings.business");
  const data = parse(businessSchema, input);
  const before = await getBusinessDetails(db);
  await write(db, actor, { "business.whatsapp": data.whatsapp });
  await writeAudit(db, { actorAdminId: actor.id, action: "settings.business", entityType: "settings", entityId: "business", before, after: data });
}
