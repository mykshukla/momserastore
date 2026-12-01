import { expect, test } from "@playwright/test";

test("every public page has the supplied logo in the header, with alt text (D-009)", async ({ page }) => {
  for (const path of ["/", "/products", "/shop-by-price"]) {
    await page.goto(path);
    const logo = page.getByRole("banner").getByRole("img", { name: "Mom's Era Store" });
    await expect(logo, path).toBeVisible();
    expect(await logo.getAttribute("src"), path).toContain("momscare-logo.png");
  }
});
