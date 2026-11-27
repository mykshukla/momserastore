import { describe, expect, it } from "vitest";
import { PERMISSION_GROUPS, PERMISSIONS } from "./permissions";

describe("permission labels", () => {
  it("list every permission exactly once, so none is missing from the Rights screen", () => {
    const shown = PERMISSION_GROUPS.flatMap((g) => g.items.map(([p]) => p));
    expect([...shown].sort()).toEqual([...PERMISSIONS].sort());
  });
});
