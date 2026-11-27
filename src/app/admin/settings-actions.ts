"use server";

import { db } from "@/db";
import { availabilityStatus } from "@/db/schema";
import { requireAdmin } from "@/modules/auth/next";
import type { Availability } from "@/modules/catalogue/products";
import { updateEnquiryRules } from "@/modules/settings/enquiry-rules";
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
