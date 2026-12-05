import { expect, test, type Page } from "@playwright/test";
import { logIn, OWNER, openAdd } from "./fixtures";

// Every enquiry below comes from one address and counts towards the rate limit (10 per 10 minutes,
// across both projects), so this file sends as few as the checks need.

async function saveSetting(page: Page, path: string, label: string, value: string) {
  await page.goto(path);
  await page.getByLabel(label).fill(value);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
}

test("a visitor sends an enquiry from the Enquiry List, gets a number, and can ask on WhatsApp (SRS 4.3, 4.4, 12)", async ({ page, browser }, testInfo) => {
  const tag = `${testInfo.project.name}-${Date.now()}`;
  await logIn(page, OWNER.username, OWNER.password);
  await saveSetting(page, "/admin/settings/business", "Store WhatsApp number", "98765 43210");
  await saveSetting(page, "/admin/settings/notifications", "Send new-enquiry alerts to (email)", "owner@example.com");

  await page.goto("/admin/catalogue/categories");

  await openAdd(page, "Add category");
  await page.getByLabel("Name", { exact: true }).filter({ visible: true }).fill(`Gifts ${tag}`);
  await page.getByRole("button", { name: "Create category" }).click();
  const href = await page.getByRole("link", { name: `Gifts ${tag}`, exact: true }).getAttribute("href");
  const created = await page.request.post("/api/v1/admin/products", {
    data: { name: `Gift box ${tag}`, sellingPrice: "100", minimumQuantity: 2, categoryId: Number(href!.split("/").pop()) },
  });
  const product = (await created.json()).data as { id: number; slug: string };
  await page.request.patch(`/api/v1/admin/products/${product.id}/status`, { data: { status: "published" } });

  // Visitor builds a list worth ₹200.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/products/${product.slug}`);
  await visitor.getByRole("button", { name: "Add to Enquiry List" }).click();
  await visitor.goto("/enquiry-list");
  await expect(visitor.getByTestId("indicative-total")).toHaveText("₹200");
  await expect(visitor.getByRole("button", { name: "Send enquiry" })).toBeEnabled(); // the list meets the rules

  // The WhatsApp link only opens a prefilled chat: name, id, price and quantity, nothing saved.
  const wa = new URL((await visitor.getByRole("link", { name: "Send this list on WhatsApp" }).getAttribute("href"))!);
  expect(wa.origin + wa.pathname).toBe("https://wa.me/919876543210");
  expect(wa.searchParams.get("text")).toContain(`Gift box ${tag} (ID ${product.id}) × 2 at ₹100 each = ₹200`);

  // The form (beside the list, D-020) refuses a bad mobile number and keeps what was typed.
  await visitor.getByLabel("Your name").fill("Priya Sharma");
  await visitor.getByLabel("City").fill("Pune");
  await visitor.getByLabel("Mobile number").fill("12345");
  await visitor.getByRole("button", { name: "Send enquiry" }).click();
  await expect(visitor.getByText("Enter a 10-digit Indian mobile number.")).toBeVisible();
  await expect(visitor.getByLabel("Your name")).toHaveValue("Priya Sharma");

  await visitor.getByLabel("Mobile number").fill("+91 98765 00001");
  await expect(visitor.getByLabel("Send me offers and new arrivals on WhatsApp")).not.toBeChecked();
  await visitor.getByRole("button", { name: "Send enquiry" }).click();
  const number = (await visitor.getByTestId("enquiry-number").textContent())!;
  expect(number).toMatch(/^ME-\d{4}-\d{5}$/);
  await expect(visitor.getByRole("heading", { name: "Enquiry sent" })).toBeVisible();
  await expect(visitor.getByText("This is an enquiry, not an order.")).toBeVisible();
  await expect(visitor.getByText("+91 98765 00001")).toBeVisible();
  await expect(visitor.getByRole("link", { name: "Chat with us now" })).toHaveAttribute("href", new RegExp(number));
  await expect(visitor.getByRole("banner").getByRole("link", { name: "Enquiry List", exact: true })).toBeVisible(); // list emptied

  // No mail server in e2e: the enquiry is saved and the unsent alert shows on the dashboard.
  // the alert runs just after the response, so give it a moment
  await expect(async () => {
    await page.goto("/admin");
    await expect(page.getByRole("row", { name: new RegExp(number) })).toContainText("mail server is not set up", { timeout: 1000 });
  }).toPass({ timeout: 10_000 });

  // The API ignores a tampered price and returns every rule problem.
  const api = visitor.request;
  const ok = await api.post("/api/v1/enquiries", {
    data: { name: "Ravi", mobile: "9876500002", lines: [{ productId: product.id, quantity: 2, price: "1" }], total: "2" },
  });
  expect(ok.status()).toBe(201);
  const low = await api.post("/api/v1/enquiries", { data: { name: "Ravi", mobile: "9876500002", lines: [{ productId: product.id, quantity: 1 }] } });
  expect(low.status()).toBe(422);
  expect((await low.json()).error.errors[0].code).toBe("below_minimum_quantity");
});

test("a visitor sends a bulk / return-gift enquiry (SRS 4.5)", async ({ page }) => {
  await page.goto("/bulk-enquiry");
  await page.getByLabel("Your name").fill("Meena");
  await page.getByLabel("Mobile number").fill("7012345678");
  await page.getByText("Baby shower", { exact: true }).click(); // occasion chip (D-020)
  await page.getByLabel("What would you like?").fill("Return gifts for 30 kids");
  await page.getByLabel("Number of gifts").fill("30");
  await page.getByLabel("Event date (optional)").fill("2026-12-24");
  await page.getByLabel("Budget per gift (optional)").fill("80");
  await page.getByRole("button", { name: "Request quote" }).click();
  await expect(page.getByTestId("enquiry-number")).toHaveText(/^ME-\d{4}-\d{5}$/);
  await expect(page.getByText("₹80")).toBeVisible();
});
