"use server";

import { db } from "@/db";
import { availabilityStatus } from "@/db/schema";
import { requireAdmin } from "@/modules/auth/next";
import type { Availability } from "@/modules/catalogue/products";
import { retryAlert } from "@/modules/enquiries/notify";
import { updateEnquiryRules } from "@/modules/settings/enquiry-rules";
import { updateBusinessDetails, updateNotificationSettings } from "@/modules/settings/notifications";
import { run, text, type ActionState } from "./action-helpers";

// Thin layer: login is checked here, the specific permission inside each module function.

export async function saveEnquiryRulesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateEnquiryRules(db, actor, {
      movAmount: text(fd, "movAmount"),
      movEnabled: fd.get("movEnabled") === "on",
      blockedAvailability: fd.getAll("blocked").map(String).filter((a): a is Availability => (availabilityStatus.enumValues as readonly string[]).includes(a)),
    });
    return { notice: "Saved. The new rules apply to the next enquiry." };
  });
}

export async function saveNotificationSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updateNotificationSettings(db, actor, { alertEmail: text(fd, "alertEmail") }));
}

export async function saveBusinessDetailsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updateBusinessDetails(db, actor, { whatsapp: text(fd, "whatsapp") }));
}

export async function retryAlertAction(enquiryId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const status = await retryAlert(db, actor, enquiryId);
    return status === "sent" ? { notice: "Alert sent." } : { error: "Still not sent. Check Settings › Notifications and the mail server." };
  });
}
