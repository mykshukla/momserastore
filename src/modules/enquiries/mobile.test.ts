import { describe, expect, it } from "vitest";
import { parseIndianMobile } from "./mobile";

describe("Indian mobile numbers (D-013)", () => {
  it("accepts 10 digits starting 6-9, with or without +91, 91 or 0, spaces and dashes", () => {
    for (const input of ["9876543210", "+91 98765 43210", "+91-98765-43210", "919876543210", "09876543210", " 98765 43210 "]) {
      expect(parseIndianMobile(input), input).toBe("+919876543210");
    }
    expect(parseIndianMobile("6000000000")).toBe("+916000000000");
  });

  it("refuses anything else", () => {
    for (const input of ["", "12345", "5876543210", "98765432101", "+1 415 555 0100", "98765abc10", "+92 9876543210"]) {
      expect(parseIndianMobile(input), input).toBeNull();
    }
  });
});
