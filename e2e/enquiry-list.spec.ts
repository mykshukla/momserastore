import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { logIn, OWNER, openAdd } from "./fixtures";

async function newCategory(page: Page, name: string) {
  await page.goto("/admin/catalogue/categories");
  await openAdd(page, "Add category");
  await page.getByLabel("Name", { exact: true }).filter({ visible: true }).fill(name);
  await page.getByRole("button", { name: "Create category" }).click();
  const link = page.getByRole("link", { name, exact: true });
  await expect(link).toBeVisible();
  return Number((await link.getAttribute("href"))!.split("/").pop());
}

async function publish(api: APIRequestContext, data: Record<string, unknown>) {
  const res = await api.post("/api/v1/admin/products", { data: { minimumQuantity: 1, ...data } });
  expect(res.status()).toBe(201);
  const p = (await res.json()).data as { id: number; slug: string };
  expect((await api.patch(`/api/v1/admin/products/${p.id}/status`, { data: { status: "published" } })).ok()).toBe(true);
  return p;
}

async function setRules(page: Page, amount: string, enabled: boolean) {
  await page.goto("/admin/settings/enquiry-rules");
  await page.getByLabel("Minimum order value (₹)").fill(amount);
  await page.getByLabel("Check the minimum order value").setChecked(enabled);
  await page.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("Saved. The new rules apply to the next enquiry.")).toBeVisible();
}

test("Enquiry List checks MOQ and MOV on the server, and MOV changes in admin apply at once (SRS 4, 12)", async ({ page, browser }, testInfo) => {
  const tag = `${testInfo.project.name}-${Date.now()}`;
  await logIn(page, OWNER.username, OWNER.password);
  const categoryId = await newCategory(page, `Enquiry ${tag}`);
  const pen = await publish(page.request, { name: `Pen ${tag}`, sellingPrice: "10", minimumQuantity: 5, categoryId });
  const bottle = await publish(page.request, { name: `Bottle ${tag}`, sellingPrice: "99", categoryId });
  const out = await publish(page.request, { name: `Lamp ${tag}`, sellingPrice: "500", availabilityStatus: "out_of_stock", categoryId });

  const visitor = await (await browser.newContext()).newPage();
  const main = visitor.getByRole("main");

  // Add the pen from its page: quantity starts at its MOQ.
  await visitor.goto(`/products/${pen.slug}`);
  await expect(visitor.getByLabel("Quantity", { exact: true })).toHaveValue("5");
  await visitor.getByRole("button", { name: "Add to Enquiry List" }).click();
  await expect(visitor.getByText("Added to your Enquiry List.")).toBeVisible();
  await expect(visitor.getByRole("banner").getByRole("link", { name: /Enquiry List/ })).toContainText("1");

  // Add the bottle from the product list (the card button adds its minimum quantity).
  await visitor.goto(`/products?q=${encodeURIComponent(tag)}`);
  await visitor.getByRole("button", { name: `Add to Enquiry List: Bottle ${tag}` }).click();
  await expect(visitor.getByRole("link", { name: `In your list ✓: Bottle ${tag}` })).toBeVisible();
  await expect(visitor.getByRole("listitem").filter({ hasText: `Lamp ${tag}` }).getByRole("button", { name: "Out of stock" })).toBeDisabled();

  await visitor.goto("/enquiry-list");
  await expect(main.getByRole("heading", { name: "Enquiry List", level: 1 })).toBeVisible();
  await expect(visitor.getByTestId("indicative-total")).toHaveText("₹149"); // 5 × 10 + 99
  await expect(main.getByText("The combined indicative value is ₹149. The minimum for an enquiry is ₹199.")).toBeVisible();

  // MOQ 5 with quantity 4 is blocked with a clear message.
  const penQty = main.getByRole("listitem").filter({ hasText: `Pen ${tag}` }).getByLabel("Quantity", { exact: true });
  await penQty.fill("4");
  await expect(main.getByText(`Pen ${tag}: the minimum quantity is 5. You asked for 4.`)).toBeVisible();

  // 10 pens + 1 bottle = 199: exactly the MOV, accepted.
  await penQty.fill("10");
  await expect(visitor.getByTestId("indicative-total")).toHaveText("₹199");
  await expect(main.getByRole("button", { name: "Send enquiry" })).toBeEnabled(); // the list meets the rules

  // The owner raises MOV, then switches it off: the next check follows at once.
  await setRules(page, "250", true);
  await visitor.reload();
  await expect(main.getByText("The combined indicative value is ₹199. The minimum for an enquiry is ₹250.")).toBeVisible();
  await setRules(page, "250", false);
  await visitor.reload();
  await expect(main.getByRole("button", { name: "Send enquiry" })).toBeEnabled(); // the list meets the rules
  await setRules(page, "199", true); // back to the starting rule for other tests

  // Remove a line.
  await main.getByRole("listitem").filter({ hasText: `Bottle ${tag}` }).getByRole("button", { name: /Remove/ }).click();
  await expect(visitor.getByTestId("indicative-total")).toHaveText("₹100");

  // The server ignores prices and totals sent by the browser, and refuses out-of-stock products.
  const check = await visitor.request.post("/api/v1/enquiry-list/check", {
    data: { lines: [{ productId: bottle.id, quantity: 2, price: "1", lineTotal: "2" }, { productId: out.id, quantity: 1 }], total: "3" },
  });
  const body = (await check.json()).data;
  expect(body.lines.find((l: { productId: number }) => l.productId === bottle.id)).toMatchObject({ unitPrice: "99.00", lineTotal: "198.00" });
  expect(body.errors.map((e: { code: string }) => e.code)).toEqual(["product_out_of_stock"]);
  expect(body.ok).toBe(false);
});
