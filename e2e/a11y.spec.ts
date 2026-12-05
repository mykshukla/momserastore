import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { logIn, OWNER } from "./fixtures";

// SRS 9.1: automated WCAG 2.1 A and AA checks on every kind of page, at phone, tablet and desktop widths.
const PUBLIC = ["/", "/products", "/shop-by-price", "/category/stationery-school-supplies", "/enquiry-list", "/enquiry", "/bulk-enquiry", "/about-us", "/contact-us", "/privacy-policy"];
const ADMIN = ["/admin", "/admin/catalogue/products", "/admin/catalogue/products/new", "/admin/catalogue/categories", "/admin/enquiries", "/admin/settings/enquiry-rules", "/admin/content/home", "/admin/administrator/users", "/admin/administrator/users/new", "/admin/administrator/roles", "/admin/administrator/login-history"];

const scan = (page: import("@playwright/test").Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
const summary = (r: Awaited<ReturnType<typeof scan>>) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);

test("public pages have no automatically detectable accessibility problems", async ({ page }) => {
  // a published product, so a product page is scanned too
  const list = await (await page.request.get("/api/v1/products")).json();
  const pages = list.data.rows[0] ? [...PUBLIC, `/products/${list.data.rows[0].slug}`] : PUBLIC;
  for (const path of pages) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(summary(await scan(page)), path).toEqual([]);
  }
});

test("admin pages have no automatically detectable accessibility problems", async ({ page }) => {
  for (const path of ["/admin/login", "/admin/forgot-password", "/admin/reset-password?token=x"]) {
    await page.goto(path);
    expect(summary(await scan(page)), path).toEqual([]);
  }
  await logIn(page, OWNER.username, OWNER.password);
  for (const path of ADMIN) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(summary(await scan(page)), path).toEqual([]);
  }
});

test("keyboard users can skip straight to the content and see where focus is", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "phone", "no keyboard on the phone project");
  await page.goto("/products");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  // focus has moved past the header into the main content, and the focused control shows an outline
  const inMain = await page.evaluate(() => !!document.activeElement?.closest("main"));
  expect(inMain).toBe(true);
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
  expect(outline).not.toBe("none");
});
