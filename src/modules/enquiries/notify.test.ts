import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import type { Tx } from "@/db";
import { enquiry } from "@/db/schema";
import { inRollback } from "@/db/test-utils";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory } from "@/modules/catalogue/categories";
import { createProduct, setProductStatus } from "@/modules/catalogue/products";
import { updateNotificationSettings } from "@/modules/settings/notifications";
import { listFailedAlerts, notifyNewEnquiry, retryAlert } from "./notify";
import { submitEnquiry } from "./submit";

async function saved(tx: Tx) {
  const { actor } = await actorFor(tx, "Owner");
  const cat = await createCategory(tx, actor, { name: `Shop ${Math.random()}` });
  const p = await createProduct(tx, actor, { name: "Lunch box", sellingPrice: "250", minimumQuantity: 1, categoryId: cat.id });
  await setProductStatus(tx, actor, p.id, "published");
  const r = await submitEnquiry(tx, { name: "Asha", mobile: "9876543210", lines: [{ productId: p.id, quantity: 1 }] }, { ip: "10.9.9.9" });
  if (!r.ok) throw new Error(JSON.stringify(r));
  const status = async () => (await tx.select().from(enquiry).where(eq(enquiry.id, r.id)))[0];
  return { actor, id: r.id, number: r.enquiryNumber, status };
}

describe("new-enquiry alert (D-013, CLAUDE.md rule 7)", () => {
  it("sends the alert to the business email with the enquiry details", () =>
    inRollback(async (tx) => {
      const { actor, id, number, status } = await saved(tx);
      await updateNotificationSettings(tx, actor, { alertEmail: "owner@example.com" });
      const send = vi.fn(async () => {});
      await notifyNewEnquiry(tx, id, send);
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({ to: "owner@example.com", subject: `New enquiry ${number}`, text: expect.stringContaining("Lunch box") }),
      );
      expect((await status()).notificationStatus).toBe("sent");
    }));

  it("when the mail server is down the enquiry stays saved, the failure is logged and shown to admin, and can be retried", () =>
    inRollback(async (tx) => {
      const { actor, id, number, status } = await saved(tx);
      await updateNotificationSettings(tx, actor, { alertEmail: "owner@example.com" });
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      await notifyNewEnquiry(tx, id, async () => {
        throw new Error("connect ECONNREFUSED 127.0.0.1:465");
      });
      const row = await status();
      expect(row).toMatchObject({ notificationStatus: "failed", customerName: "Asha" });
      expect(row.notificationError).toContain("ECONNREFUSED");
      expect(log).toHaveBeenCalled();
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/Asha|9876543210/); // no personal data in logs
      log.mockRestore();

      const failed = await listFailedAlerts(tx, actor);
      expect(failed.map((f) => f.enquiryNumber)).toContain(number);
      await retryAlert(tx, actor, id, async () => {});
      expect((await status()).notificationStatus).toBe("sent");
    }));

  it("with no alert email set, the enquiry is marked so the admin panel shows it", () =>
    inRollback(async (tx) => {
      const { actor, id, status } = await saved(tx);
      const send = vi.fn(async () => {});
      await notifyNewEnquiry(tx, id, send);
      expect(send).not.toHaveBeenCalled();
      expect((await status()).notificationStatus).toBe("not_configured");
      expect((await listFailedAlerts(tx, actor)).map((f) => f.id)).toContain(id);
    }));

  it("only people who can view enquiries see or retry failed alerts", () =>
    inRollback(async (tx) => {
      const { id } = await saved(tx);
      const staff = (await actorFor(tx, "Catalogue staff")).actor;
      await expect(listFailedAlerts(tx, staff)).rejects.toThrow();
      await expect(retryAlert(tx, staff, id, async () => {})).rejects.toThrow();
    }));
});
