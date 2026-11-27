import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, businessSetting } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { getEnquiryRules, updateEnquiryRules } from "./enquiry-rules";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("Settings › Enquiry rules (SRS 6.4, D-011)", () => {
  it("starts from the seed: MOV 199 on, Out of stock blocked", () =>
    inRollback(async (tx) => {
      await actorFor(tx, "Owner"); // seeds
      expect(await getEnquiryRules(tx)).toEqual({ movAmount: "199.00", movEnabled: true, blockedAvailability: ["out_of_stock"] });
    }));

  it("saves exact values, has no maximum, and writes the activity log", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      await updateEnquiryRules(tx, actor, { movAmount: "2,500.5", movEnabled: false, blockedAvailability: ["out_of_stock", "enquire"] });
      expect(await getEnquiryRules(tx)).toEqual({ movAmount: "2500.50", movEnabled: false, blockedAvailability: ["enquire", "out_of_stock"] });
      const [row] = await tx.select().from(businessSetting).where(eq(businessSetting.key, "mov.amount"));
      expect(row.updatedBy).toBe(actor.id);
      const log = await tx.select().from(auditLog).where(eq(auditLog.action, "settings.enquiry_rules"));
      expect(log[0].before).toMatchObject({ movAmount: "199.00" });
      await updateEnquiryRules(tx, actor, { movAmount: "9999999999.99", movEnabled: true, blockedAvailability: [] });
      expect((await getEnquiryRules(tx)).movAmount).toBe("9999999999.99");
    }));

  it("refuses a bad amount, an unknown status and a user without settings.enquiry_rules", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const ok = { movAmount: "199", movEnabled: true, blockedAvailability: ["out_of_stock" as const] };
      expect(await code(updateEnquiryRules(tx, actor, { ...ok, movAmount: "abc" }))).toBe("invalid");
      expect(await code(updateEnquiryRules(tx, actor, { ...ok, movAmount: "0" }))).toBe("invalid");
      expect(await code(updateEnquiryRules(tx, actor, { ...ok, blockedAvailability: ["sold"] as never }))).toBe("invalid");
      const manager = (await actorFor(tx, "Manager")).actor;
      expect(await code(updateEnquiryRules(tx, manager, ok))).toBe("forbidden");
    }));
});
