import { describe, expect, it } from "vitest";
import { clientIpFrom } from "./client-ip";

const headers = (h: Record<string, string>) => (name: string) => h[name] ?? null;

describe("client IP behind the hosting proxy (D-006, D-018)", () => {
  it("reads only the header the proxy sets, never X-Forwarded-For", () => {
    expect(clientIpFrom(headers({ "x-real-ip": "49.36.1.2", "x-forwarded-for": "1.1.1.1" }))).toBe("49.36.1.2");
    expect(clientIpFrom(headers({ "x-forwarded-for": "1.1.1.1" }))).toBeNull();
    expect(clientIpFrom(headers({}))).toBeNull();
  });

  it("can use another header when the hosting changes", () => {
    expect(clientIpFrom(headers({ "cf-connecting-ip": "49.36.9.9" }), "CF-Connecting-IP")).toBe("49.36.9.9");
  });
});
