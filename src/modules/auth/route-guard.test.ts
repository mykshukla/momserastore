import { describe, expect, it } from "vitest";
import { inRollback } from "@/db/test-utils";
import { handleAdminRequest } from "./route-guard";
import { SESSION_COOKIE } from "./session";
import { actorFor } from "./test-fixtures";

const ok = async () => Response.json({ ok: true, data: "secret" });

function req(method: string, token?: string, origin?: string) {
  const headers = new Headers({ host: "shop.test" });
  if (token) headers.set("cookie", `${SESSION_COOKIE}=${token}`);
  if (origin) headers.set("origin", origin);
  return new Request("http://shop.test/api/v1/admin/products", { method, headers });
}

describe("admin API routes (SRS 12: admin access without login)", () => {
  it("reject a request without login with 401", () =>
    inRollback(async (tx) => {
      const res = await handleAdminRequest(tx, req("GET"), "products.view", ok);
      expect(res.status).toBe(401);
      expect(await res.text()).not.toContain("secret");
    }));

  it("reject a logged-in user without the permission with 403", () =>
    inRollback(async (tx) => {
      const { token } = await actorFor(tx, "Enquiry staff");
      const res = await handleAdminRequest(tx, req("GET", token), "products.edit", ok);
      expect(res.status).toBe(403);
    }));

  it("allow a user with the permission", () =>
    inRollback(async (tx) => {
      const { token } = await actorFor(tx, "Catalogue staff");
      const res = await handleAdminRequest(tx, req("GET", token), "products.edit", ok);
      expect(res.status).toBe(200);
    }));

  it("reject a cross-site write even with a valid session (CSRF)", () =>
    inRollback(async (tx) => {
      const { token } = await actorFor(tx, "Owner");
      expect((await handleAdminRequest(tx, req("POST", token, "https://evil.example"), "products.edit", ok)).status).toBe(403);
      expect((await handleAdminRequest(tx, req("POST", token, "http://shop.test"), "products.edit", ok)).status).toBe(200);
    }));

  it("reject a user who still has to change the temporary password", () =>
    inRollback(async (tx) => {
      const { token } = await actorFor(tx, "Owner", { mustChangePassword: true });
      expect((await handleAdminRequest(tx, req("GET", token), "products.view", ok)).status).toBe(403);
    }));
});
