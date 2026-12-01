"use server";

import { db } from "@/db";
import { availabilityStatus } from "@/db/schema";
import { requireAdmin } from "@/modules/auth/next";
import type { Availability } from "@/modules/catalogue/products";
import { retryAlert } from "@/modules/enquiries/notify";
import { updateEnquiryRules } from "@/modules/settings/enquiry-rules";
import { updateBusinessDetails, updateNotificationSettings } from "@/modules/settings/notifications";
import { createPriceRange, deletePriceRange, movePriceRange, setPriceRangeStatus, updatePriceRange } from "@/modules/settings/price-ranges";
import { updateSeoSettings } from "@/modules/seo/seo";
import { updateSecuritySettings } from "@/modules/settings/security";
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
  return run(() =>
    updateBusinessDetails(db, actor, { whatsapp: text(fd, "whatsapp"), phone: text(fd, "phone"), email: text(fd, "email"), address: text(fd, "address") }),
  );
}

export async function retryAlertAction(enquiryId: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const status = await retryAlert(db, actor, enquiryId);
    return status === "sent" ? { notice: "Alert sent." } : { error: "Still not sent. Check Settings › Notifications and the mail server." };
  });
}

// ---------- Price ranges ----------

const rangeInput = (fd: FormData) => ({ label: text(fd, "label"), tagline: text(fd, "tagline"), minPrice: text(fd, "minPrice"), maxPrice: text(fd, "maxPrice") });

export async function createPriceRangeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    const r = await createPriceRange(db, actor, rangeInput(fd));
    return { notice: `Range ${r.label} added.` };
  });
}

export async function updatePriceRangeAction(id: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updatePriceRange(db, actor, id, rangeInput(fd)));
}

export async function setPriceRangeStatusAction(id: number, status: "active" | "inactive"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await setPriceRangeStatus(db, actor, id, status);
    return {};
  });
}

export async function movePriceRangeAction(id: number, direction: "up" | "down"): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await movePriceRange(db, actor, id, direction);
    return {};
  });
}

export async function deletePriceRangeAction(id: number): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await deletePriceRange(db, actor, id);
    return { notice: "Range deleted." };
  });
}

// ---------- Security ----------

export async function saveSecuritySettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(async () => {
    await updateSecuritySettings(db, actor, {
      sessionHours: text(fd, "sessionHours"),
      maxFailedAttempts: text(fd, "maxFailedAttempts"),
      lockoutMinutes: text(fd, "lockoutMinutes"),
      enquiryLimit: text(fd, "enquiryLimit"),
    });
    return { notice: "Saved. New limits apply from the next login or enquiry." };
  });
}

export async function saveSeoSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const actor = await requireAdmin();
  return run(() => updateSeoSettings(db, actor, { siteDescription: text(fd, "siteDescription") }));
}
