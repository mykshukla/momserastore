import { expect, test } from "@playwright/test";
import { logIn, OWNER } from "./fixtures";

test("every public page has its own title, description and canonical link; products have structured data (SRS 9.4)", async ({ page, browser }, testInfo) => {
  const tag = `${testInfo.project.name}-${Date.now()}`;
  await logIn(page, OWNER.username, OWNER.password);
  const created = await page.request.post("/api/v1/admin/products", {
    data: { name: `Seo bottle ${tag}`, description: `A steel bottle that keeps water cool. ${tag}`, sellingPrice: "349", minimumQuantity: 1, categoryId: 1 },
  });
  const product = (await created.json()).data as { id: number; slug: string };
  await page.request.patch(`/api/v1/admin/products/${product.id}/status`, { data: { status: "published" } });
  const draft = (await (await page.request.post("/api/v1/admin/products", { data: { name: `Seo draft ${tag}`, sellingPrice: "1", minimumQuantity: 1, categoryId: 1 } })).json()).data;

  const visitor = await (await browser.newContext()).newPage();
  const pages = ["/", "/products", "/shop-by-price", "/bulk-enquiry", "/category/stationery-school-supplies", `/products/${product.slug}`, "/about-us", "/contact-us", "/privacy-policy", "/terms", "/shipping-delivery", "/return-cancellation"];
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of pages) {
    await visitor.goto(path);
    const title = await visitor.title();
    const description = await visitor.locator('meta[name="description"]').getAttribute("content");
    const canonical = await visitor.locator('link[rel="canonical"]').getAttribute("href");
    expect(title, path).toContain("Mom's Era Store");
    expect(description?.length, path).toBeGreaterThan(10);
    expect(new URL(canonical!).pathname, path).toBe(path);
    expect(await visitor.locator('meta[property="og:title"]').getAttribute("content"), path).toBeTruthy();
    expect(await visitor.locator('meta[property="og:image"]').count(), path).toBeGreaterThan(0);
    titles.add(title);
    descriptions.add(description!);
  }
  expect(titles.size, "titles are unique").toBe(pages.length);

  // Product page: its own description and Product structured data.
  await visitor.goto(`/products/${product.slug}`);
  expect(await visitor.locator('meta[name="description"]').getAttribute("content")).toContain("keeps water cool");
  const ld = JSON.parse((await visitor.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld).toMatchObject({ "@type": "Product", name: `Seo bottle ${tag}`, offers: { priceCurrency: "INR", price: "349.00" } });

  // Filtered lists point search engines at the plain list; the Enquiry List is not indexed.
  await visitor.goto("/products?sort=price_asc&page=2");
  expect(new URL((await visitor.locator('link[rel="canonical"]').getAttribute("href"))!).pathname).toBe("/products");
  await visitor.goto("/enquiry-list");
  expect(await visitor.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");

  // robots.txt and sitemap.xml.
  const robots = await (await visitor.request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/admin/);
  expect(robots).toMatch(/Disallow: \/api/);
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
  const sitemap = await (await visitor.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`/products/${product.slug}</loc>`);
  expect(sitemap).not.toContain(`/products/${draft.slug}<`);
  expect(sitemap).toContain("/about-us</loc>");
});
