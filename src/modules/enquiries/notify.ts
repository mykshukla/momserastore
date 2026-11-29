import { asc, desc, eq, inArray } from "drizzle-orm";
import nodemailer from "nodemailer";
import type { DbOrTx } from "@/db";
import { enquiry, enquiryItem } from "@/db/schema";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { rupees } from "@/modules/catalogue/format";
import { getNotificationSettings } from "@/modules/settings/notifications";

export type Mail = { to: string; subject: string; text: string };
export type SendMail = (mail: Mail) => Promise<void>;

/** Sends through the mail server in SMTP_URL (e.g. smtps://user:password@smtp.example.com:465). */
export const sendWithSmtp: SendMail = async (mail) => {
  const url = process.env.SMTP_URL;
  if (!url) throw new Error("The mail server is not set up (SMTP_URL is empty).");
  await nodemailer.createTransport(url).sendMail({
    from: process.env.SMTP_FROM || undefined,
    ...mail,
    signal: AbortSignal.timeout(20_000),
  });
};

async function loadEnquiry(db: DbOrTx, id: number) {
  const [e] = await db.select().from(enquiry).where(eq(enquiry.id, id));
  if (!e) throw new AppError("not_found", "Enquiry not found.");
  const items = await db.select().from(enquiryItem).where(eq(enquiryItem.enquiryId, id)).orderBy(asc(enquiryItem.id));
  return { e, items };
}

function mailText({ e, items }: Awaited<ReturnType<typeof loadEnquiry>>) {
  return [
    `New ${e.type === "bulk" ? "bulk / return-gift " : ""}enquiry ${e.enquiryNumber}`,
    "",
    `Name: ${e.customerName}`,
    `Mobile: ${e.mobileE164}`,
    e.email && `Email: ${e.email}`,
    `Wants offers on WhatsApp: ${e.marketingConsent ? "yes" : "no"}`,
    "",
    ...items.map(
      (i) =>
        `• ${i.productNameSnapshot}${i.variantLabelSnapshot ? `, ${i.variantLabelSnapshot}` : ""} (ID ${i.productId}) × ${i.quantity} at ${rupees(i.unitPriceSnapshot)} = ${rupees(i.lineTotal)}`,
    ),
    e.indicativeTotal && `Combined indicative value: ${rupees(e.indicativeTotal)}`,
    e.bulkProductOrCategory && `Products / category: ${e.bulkProductOrCategory}`,
    e.bulkQuantity !== null && `Quantity: ${e.bulkQuantity}`,
    e.eventDate && `Event date: ${e.eventDate}`,
    e.budgetPerGift && `Budget per gift: ${rupees(e.budgetPerGift)}`,
    e.message && `\nMessage:\n${e.message}`,
    "",
    "This is an enquiry, not a confirmed order. Contact the customer to confirm details.",
  ]
    .filter((l): l is string => typeof l === "string")
    .join("\n");
}

/**
 * Emails the new-enquiry alert. Never throws: the enquiry is already saved, and any failure is
 * stored on it (shown in admin) and logged without personal data (CLAUDE.md rule 7).
 */
export async function notifyNewEnquiry(db: DbOrTx, id: number, send: SendMail = sendWithSmtp) {
  const loaded = await loadEnquiry(db, id);
  const { alertEmail } = await getNotificationSettings(db);
  if (!alertEmail) {
    await db.update(enquiry).set({ notificationStatus: "not_configured", notificationError: null }).where(eq(enquiry.id, id));
    return;
  }
  try {
    await send({ to: alertEmail, subject: `New enquiry ${loaded.e.enquiryNumber}`, text: mailText(loaded) });
    await db.update(enquiry).set({ notificationStatus: "sent", notificationError: null }).where(eq(enquiry.id, id));
  } catch (err) {
    const reason = (err instanceof Error ? err.message : String(err)).slice(0, 500);
    console.error(`[enquiry-alert] ${loaded.e.enquiryNumber} not sent: ${reason}`);
    await db.update(enquiry).set({ notificationStatus: "failed", notificationError: reason }).where(eq(enquiry.id, id));
  }
}

/** Enquiries whose alert failed or could not be sent, newest first (for the admin dashboard). */
export async function listFailedAlerts(db: DbOrTx, actor: AdminActor) {
  assertCan(actor, "enquiries.view");
  return db
    .select({
      id: enquiry.id,
      enquiryNumber: enquiry.enquiryNumber,
      createdAt: enquiry.createdAt,
      notificationStatus: enquiry.notificationStatus,
      notificationError: enquiry.notificationError,
    })
    .from(enquiry)
    .where(inArray(enquiry.notificationStatus, ["failed", "not_configured"]))
    .orderBy(desc(enquiry.createdAt))
    .limit(50);
}

export async function retryAlert(db: DbOrTx, actor: AdminActor, id: number, send: SendMail = sendWithSmtp) {
  assertCan(actor, "enquiries.update");
  await notifyNewEnquiry(db, id, send);
  const [{ status }] = await db.select({ status: enquiry.notificationStatus }).from(enquiry).where(eq(enquiry.id, id));
  await writeAudit(db, { actorAdminId: actor.id, action: "enquiry.retry_alert", entityType: "enquiry", entityId: id, after: { status } });
  return status;
}
