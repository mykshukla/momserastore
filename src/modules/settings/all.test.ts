import { describe, expect, it } from "vitest";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { readSettings, writeSettings } from "./all";
import { getBusinessDetails } from "./notifications";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("GET/PUT /api/v1/admin/settings (SRS 7.2)", () => {
  it("returns every settings section the user may manage, and only those", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const all = await readSettings(tx, actor);
      expect(Object.keys(all).sort()).toEqual(["business", "enquiryRules", "notifications", "priceRanges", "security"]);
      expect(all.enquiryRules).toMatchObject({ movAmount: "199.00", movEnabled: true });
      const manager = (await actorFor(tx, "Manager")).actor;
      expect(await code(readSettings(tx, manager))).toBe("forbidden");
    }));

  it("updates the sections sent, each checked against its own right, all or nothing", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      await writeSettings(tx, actor, {
        business: { whatsapp: "9876543210", phone: "080 4000 1234", email: "hello@example.com", address: "12 MG Road, Pune" },
        enquiryRules: { movAmount: "299", movEnabled: true, blockedAvailability: ["out_of_stock"] },
      });
      expect(await getBusinessDetails(tx)).toEqual({ whatsapp: "+919876543210", phone: "080 4000 1234", email: "hello@example.com", address: "12 MG Road, Pune" });
      expect((await readSettings(tx, actor)).enquiryRules).toMatchObject({ movAmount: "299.00" });

      const before = await readSettings(tx, actor);
      expect(await code(writeSettings(tx, actor, { business: { whatsapp: "", phone: "", email: "", address: "" }, enquiryRules: { movAmount: "abc", movEnabled: true, blockedAvailability: [] } }))).toBe("invalid");
      expect(await readSettings(tx, actor)).toEqual(before);
      expect(await code(writeSettings(tx, actor, { unknown: {} } as never))).toBe("invalid");
    }));

  it("refuses a business email that is not an email", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect(await code(writeSettings(tx, actor, { business: { whatsapp: "", phone: "", email: "nope", address: "" } }))).toBe("invalid");
    }));
});
