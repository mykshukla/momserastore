import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { logIn, OWNER } from "./fixtures";

test("admin product API refuses a visitor without login, with the JSON envelope (SRS 12)", async ({ request }) => {
  const list = await request.get("/api/v1/admin/products");
  expect(list.status()).toBe(401);
  expect((await list.json()).ok).toBe(false);
  const create = await request.post("/api/v1/admin/products", { data: { name: "X", sellingPrice: "10" } });
  expect(create.status()).toBe(401);
  const status = await request.patch("/api/v1/admin/products/1/status", { data: { status: "published" } });
  expect(status.status()).toBe(401);
});

test("owner builds the catalogue: category, subcategory, products at ₹500 and above ₹1,000, images, publish", async ({ page }, testInfo) => {
  const tag = testInfo.project.name;
  await logIn(page, OWNER.username, OWNER.password);
  const nav = page.getByRole("navigation", { name: "Admin" });

  // Category and subcategory (SRS 12: saved and displayed according to status and order).
  await nav.getByRole("link", { name: "Categories" }).click();
  await field(page, "Name").fill(`Toys ${tag}`);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page.getByRole("link", { name: `Toys ${tag}` })).toBeVisible();
  await field(page, "Name").fill(`Puzzles ${tag}`);
  await field(page, "Inside").selectOption({ label: `Toys ${tag} (as a subcategory)` });
  await page.getByRole("button", { name: "Create category" }).click();
  const subRow = page.getByRole("row", { name: new RegExp(`Puzzles ${tag}`) });
  await expect(subRow).toContainText("Shown");

  // A product at ₹500, with MRP; nothing in the form sets a maximum.
  await nav.getByRole("link", { name: "Products" }).click();
  await page.getByRole("link", { name: "Add product" }).click();
  const price = field(page, "Selling price (₹)");
  expect(await price.getAttribute("max")).toBeNull();
  expect(await price.getAttribute("maxlength")).toBeNull();
  await field(page, "Product name").fill(`Wooden puzzle ${tag}`);
  await price.fill("500");
  await field(page, "MRP (₹, optional)").fill("650");
  await field(page, "Minimum quantity").fill("2");
  await field(page, "Category").selectOption({ label: `   ↳ Puzzles ${tag}` });
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("Product saved as a draft.")).toBeVisible();
  await expect(field(page, "Selling price (₹)")).toHaveValue("500.00");

  // An MRP below the price is refused and the typed values stay in the form.
  await field(page, "MRP (₹, optional)").fill("400");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("MRP can't be lower than the selling price.")).toBeVisible();
  await expect(field(page, "MRP (₹, optional)")).toHaveValue("400");

  // Upload an image; an executable is refused.
  const photo = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: "#fd915e" } }).jpeg().toBuffer();
  await field(page, "New image").setInputFiles({ name: "puzzle.jpg", mimeType: "image/jpeg", buffer: photo });
  await field(page, "Describe the image (alt text)").fill("Wooden puzzle, top view");
  await page.getByRole("button", { name: "Upload image" }).click();
  const img = page.getByRole("img", { name: "Wooden puzzle, top view" });
  await expect(img).toBeVisible();
  const src = await img.getAttribute("src");
  const served = await page.request.get(src!);
  expect(served.headers()["content-type"]).toBe("image/webp");
  expect((await sharp(await served.body()).metadata()).width).toBe(1600);

  await field(page, "New image").setInputFiles({
    name: "setup.exe",
    mimeType: "application/x-msdownload",
    buffer: Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200)]),
  });
  await field(page, "Describe the image (alt text)").fill("Not a picture");
  await page.getByRole("button", { name: "Upload image" }).click();
  await expect(page.getByText("Upload a JPG, PNG or WebP image up to 5 MB.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Not a picture" })).toHaveCount(0);

  // Publish.
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Status now: Published")).toBeVisible();

  // A product above ₹1,000 through the admin API (POST then PUT), same rules.
  const created = await page.request.post("/api/v1/admin/products", {
    data: { name: `Kitchen set ${tag}`, sellingPrice: "1499.50", minimumQuantity: 1, categoryId: await categoryIdOf(page, `Toys ${tag}`) },
  });
  expect(created.status()).toBe(201);
  const body = await created.json();
  expect(body.data.sellingPrice).toBe("1499.50");
  expect(body.data.productStatus).toBe("draft");
  const big = await page.request.put(`/api/v1/admin/products/${body.data.id}`, {
    data: { ...body.data, sellingPrice: "250000", mrp: null },
  });
  expect((await big.json()).data.sellingPrice).toBe("250000.00");

  // Search, filter and sort the list; the top category includes its subcategory's products.
  await nav.getByRole("link", { name: "Products" }).click();
  await field(page, "Category").selectOption({ label: `Toys ${tag}` });
  await field(page, "Sort").selectOption({ label: "Price: high to low" });
  await page.getByRole("button", { name: "Apply" }).click();
  const names = page.getByRole("table").getByRole("link");
  await expect(names).toHaveText([`Kitchen set ${tag}`, `Wooden puzzle ${tag}`]);
  await field(page, "Status").selectOption({ label: "Published" });
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(names).toHaveText([`Wooden puzzle ${tag}`]);
});

/** Next keeps earlier pages in the DOM (hidden), so only match the field on the visible page. */
const field = (page: import("@playwright/test").Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

async function categoryIdOf(page: import("@playwright/test").Page, name: string) {
  await page.goto("/admin/catalogue/categories");
  const href = await page.getByRole("link", { name, exact: true }).getAttribute("href");
  return Number(href!.split("/").pop());
}
