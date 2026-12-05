import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { logIn, OWNER, openAdd } from "./fixtures";

/** Owner creates a category in the admin and returns its id. */
async function newCategory(page: Page, name: string) {
  await page.goto("/admin/catalogue/categories");
  await openAdd(page, "Add category");
  await page.getByLabel("Name", { exact: true }).filter({ visible: true }).fill(name);
  await page.getByRole("button", { name: "Create category" }).click();
  const link = page.getByRole("link", { name, exact: true });
  await expect(link).toBeVisible();
  return Number((await link.getAttribute("href"))!.split("/").pop());
}

async function newProduct(api: APIRequestContext, data: Record<string, unknown>, status?: string) {
  const res = await api.post("/api/v1/admin/products", { data: { minimumQuantity: 1, ...data } });
  expect(res.status()).toBe(201);
  const p = (await res.json()).data;
  if (status) expect((await api.patch(`/api/v1/admin/products/${p.id}/status`, { data: { status } })).ok()).toBe(true);
  return p as { id: number; slug: string };
}

test("only published products in shown categories reach the public pages and API (SRS 7.2, 12)", async ({ page, browser }, testInfo) => {
  const tag = `${testInfo.project.name}-${Date.now()}`;
  await logIn(page, OWNER.username, OWNER.password);
  const admin = page.request;
  const categoryId = await newCategory(page, `Stationery ${tag}`);
  const shown = await newProduct(admin, { name: `Gel pen ${tag}`, sellingPrice: "10", mrp: "15", minimumQuantity: 5, categoryId }, "published");
  const draft = await newProduct(admin, { name: `Draft pencil ${tag}`, sellingPrice: "5", categoryId });
  const dear = await newProduct(admin, { name: `Fountain pen ${tag}`, sellingPrice: "125000", categoryId }, "published");

  // A visitor, not logged in.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/products?q=${encodeURIComponent(tag)}`);
  const cards = visitor.getByRole("main").getByRole("list", { name: "Products" }).getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(visitor.getByRole("heading", { name: `Gel pen ${tag}` })).toBeVisible();
  await expect(visitor.getByRole("heading", { name: `Draft pencil ${tag}` })).toHaveCount(0);
  await expect(cards.filter({ hasText: `Gel pen ${tag}` })).toContainText("min 5");

  // Product details.
  await visitor.getByRole("link", { name: `Gel pen ${tag}`, exact: true }).click();
  await expect(visitor.getByRole("heading", { level: 1, name: `Gel pen ${tag}` })).toBeVisible();
  await expect(visitor.getByRole("article").getByText("₹10", { exact: true })).toBeVisible();
  await expect(visitor.getByRole("main")).toContainText("Minimum qty5");
  // Next streams pages, so a missing product is a "not found" page marked noindex (status 200; see D-010).
  await visitor.goto(`/products/${draft.slug}`);
  await expect(visitor.getByText("This page could not be found.")).toBeVisible();
  await expect(visitor.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await expect(visitor.getByRole("heading", { name: `Draft pencil ${tag}` })).toHaveCount(0);

  // Shop by price: the open-ended range includes ₹1,25,000 (no upper limit).
  await visitor.goto("/shop-by-price");
  await visitor.getByRole("link", { name: "₹501+" }).click();
  await visitor.waitForURL(/[?&]price=\d+/);
  await visitor.goto(`${visitor.url()}&q=${encodeURIComponent(tag)}`); // header search box, as a URL
  const priced = visitor.getByRole("main").getByRole("list", { name: "Products" }).getByRole("listitem");
  await expect(priced).toHaveCount(1);
  await expect(priced).toContainText(`Fountain pen ${tag}`);

  // Public API: same rule, same envelope.
  const api = visitor.request;
  const list = await (await api.get(`/api/v1/products?q=${encodeURIComponent(tag)}&sort=price_asc`)).json();
  expect(list.ok).toBe(true);
  expect(list.data.rows.map((r: { name: string }) => r.name)).toEqual([`Gel pen ${tag}`, `Fountain pen ${tag}`]);
  expect(JSON.stringify(list)).not.toContain("productStatus");
  expect((await api.get(`/api/v1/products/${draft.id}`)).status()).toBe(404);
  expect((await (await api.get(`/api/v1/products/${shown.id}`)).json()).data.sellingPrice).toBe("10.00");
  const categories = (await (await api.get("/api/v1/categories")).json()).data;
  expect(categories.map((c: { id: number }) => c.id)).toContain(categoryId);
  const ranges = (await (await api.get("/api/v1/price-ranges")).json()).data;
  expect(ranges.at(-1).maxPrice).toBeNull();

  // Deactivating the product removes it at once (SRS 12).
  expect((await admin.patch(`/api/v1/admin/products/${shown.id}/status`, { data: { status: "inactive" } })).ok()).toBe(true);
  expect((await api.get(`/api/v1/products/${shown.id}`)).status()).toBe(404);
  await visitor.goto(`/products?q=${encodeURIComponent(tag)}`);
  await expect(visitor.getByRole("heading", { name: `Gel pen ${tag}` })).toHaveCount(0);

  // Hiding the category hides its products and its page (D-007).
  await page.goto("/admin/catalogue/categories");
  await openAdd(page, "Add category");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("row", { name: new RegExp(`Stationery ${tag}`) }).getByRole("button", { name: "Hide" }).click();
  await expect(page.getByRole("row", { name: new RegExp(`Stationery ${tag}`) })).toContainText("Hidden");
  expect((await api.get(`/api/v1/products/${dear.id}`)).status()).toBe(404);
  await visitor.goto(`/products?q=${encodeURIComponent(tag)}`);
  await expect(visitor.getByText("No products match these filters").filter({ visible: true })).toBeVisible();
});
