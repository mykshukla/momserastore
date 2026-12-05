import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { logIn, OWNER, openAdd } from "./fixtures";

const visible = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

test("the owner changes every piece of visible business text and setting without a code change (S3.1)", async ({ page, browser }, testInfo) => {
  const tag = `${testInfo.project.name}-${Date.now()}`;
  await logIn(page, OWNER.username, OWNER.password);

  // Content › Home page: texts and banner image.
  await page.goto("/admin/content/home");
  await visible(page, "Top bar (optional; the minimum enquiry value is added automatically)").fill(`Top bar ${tag}`);
  await visible(page, "Small label above the headline (optional)").fill(`Kicker ${tag}`);
  await visible(page, "Banner headline (put *stars* around words to show them in italic)").fill(`Headline *${tag}*`);
  await visible(page, "Banner text").fill(`Banner text ${tag}`);
  await visible(page, "Bulk and return gifts: title").fill(`Bulk title ${tag}`);
  await visible(page, "Bulk and return gifts: text").fill(`Bulk text ${tag}`);
  await visible(page, "Why section: title").fill(`Why ${tag}`);
  await visible(page, "Why section: points (one per line, up to 8; write Title: description)").fill(`Point one ${tag}: first\nPoint two ${tag}: second`);
  await page.getByRole("button", { name: "Save texts" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const banner = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#fd915e" } }).jpeg().toBuffer();
  await visible(page, "New banner image (JPG, PNG or WebP, up to 5 MB)").setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: banner });
  await visible(page, "Describe the image (alt text)").fill(`Banner ${tag}`);
  await page.getByRole("button", { name: "Upload image" }).click();
  await expect(page.getByText("Banner image saved.")).toBeVisible();

  // Content › Pages: About Us.
  await page.goto("/admin/content/pages/about");
  await visible(page, "Title").fill(`About ${tag}`);
  await visible(page, "Page text").fill(`## Our story ${tag}\nWe started small.\n\n- Friendly\n- Local`);
  await page.getByRole("button", { name: "Save page" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  // Settings › Business details.
  await page.goto("/admin/settings/business");
  await visible(page, "Store WhatsApp number").fill("98765 43210");
  await visible(page, "Phone").fill("080 4000 1234");
  await visible(page, "Business email").fill(`hello-${tag}@example.com`);
  await visible(page, "Address").fill(`Shop 4, Market Road ${tag}`);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  // Settings › Price ranges: an open-ended range.
  await page.goto("/admin/settings/price-ranges");
  const from = { phone: "2001", tablet: "4001", desktop: "3001" }[testInfo.project.name] ?? "5001";
  await openAdd(page, "Add range");
  await page.locator("#min-new").fill(from);
  await page.getByRole("button", { name: "Save range" }).click();
  const rangeLabel = `₹${Number(from).toLocaleString("en-IN")}+`;
  await expect(page.getByRole("heading", { name: rangeLabel })).toBeVisible();

  // Settings › Security: saved as they are (lowering them here would slow other tests).
  await page.goto("/admin/settings/security");
  await expect(visible(page, "Stay logged in for (hours)")).toHaveValue("12");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. New limits apply from the next login or enquiry.")).toBeVisible();

  // The settings API returns every section and accepts a change.
  const api = await (await page.request.get("/api/v1/admin/settings")).json();
  expect(Object.keys(api.data).sort()).toEqual(["business", "enquiryRules", "notifications", "priceRanges", "security"]);
  expect(api.data.business.phone).toBe("080 4000 1234");
  const put = await page.request.put("/api/v1/admin/settings", { data: { enquiryRules: { ...api.data.enquiryRules } } });
  expect(put.status()).toBe(200);

  // A visitor sees all of it.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  const main = visitor.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: `Headline ${tag}` })).toBeVisible();
  await expect(main.getByRole("heading", { level: 1 }).locator("em")).toHaveText(tag); // *stars* make italic
  await expect(main).toContainText(`Kicker ${tag}`);
  await expect(visitor.getByText(`Top bar ${tag}`)).toBeVisible();
  await expect(main).toContainText(`Banner text ${tag}`);
  await expect(main.getByRole("img", { name: `Banner ${tag}` })).toBeVisible();
  await expect(main).toContainText(`Bulk title ${tag}`);
  await expect(main).toContainText(`Point two ${tag}`);
  await expect(main.getByRole("link", { name: rangeLabel })).toBeVisible();
  await expect(main.getByRole("link", { name: "Stationery & School Supplies" })).toBeVisible();
  // header contact entry, in the top bar above the header (D-020)
  await expect(visitor.getByRole("link", { name: "WhatsApp us" })).toHaveAttribute("href", "https://wa.me/919876543210");
  const footer = visitor.getByRole("contentinfo");
  await expect(footer).toContainText(`hello-${tag}@example.com`);
  await expect(footer).toContainText(`Shop 4, Market Road ${tag}`);
  await expect(footer.getByRole("link", { name: "Privacy Policy" })).toBeVisible();

  await footer.getByRole("link", { name: "About Us" }).click();
  await expect(visitor.getByRole("heading", { level: 1, name: `About ${tag}` })).toBeVisible();
  await expect(visitor.getByRole("heading", { level: 2, name: `Our story ${tag}` })).toBeVisible();
  await expect(visitor.getByRole("main").getByRole("listitem")).toHaveText(["Friendly", "Local"]);

  for (const path of ["/contact-us", "/privacy-policy", "/terms", "/shipping-delivery", "/return-cancellation"]) {
    await visitor.goto(path);
    await expect(visitor.getByRole("heading", { level: 1 }), path).toBeVisible();
  }
  await visitor.goto("/contact-us");
  await expect(visitor.getByRole("main")).toContainText("080 4000 1234");
});
