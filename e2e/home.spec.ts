import { expect, test } from "@playwright/test";

test("home page shows the supplied logo with alt text", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("img", { name: "Mom's Era Store" })).toBeVisible();
});
