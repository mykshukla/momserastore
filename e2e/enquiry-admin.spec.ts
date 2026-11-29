import { expect, test } from "@playwright/test";
import { logIn, OWNER } from "./fixtures";

// Uses the bulk form so the Enquiry List rate limit stays free for enquiry-submit.spec.ts.

test("customer details never reach a public endpoint; admin finds, updates and exports the enquiry (SRS 6.3, 12)", async ({ page, request }, testInfo) => {
  const name = `Zoya ${testInfo.project.name} ${Date.now()}`;
  const mobileDigits = testInfo.project.name === "phone" ? "9811100001" : "9811100002";
  const sent = await request.post("/api/v1/bulk-enquiries", {
    data: { name, mobile: mobileDigits, productOrCategory: "Party return gifts", quantity: 25, message: "Call after 6 pm" },
  });
  expect(sent.status()).toBe(201);
  const sentBody = await sent.text();
  const number = JSON.parse(sentBody).data.enquiryNumber as string;
  expect(sentBody).not.toContain(name);

  // Every public endpoint and page, checked for the customer's name and number.
  const publicResponses = [
    await request.get("/api/v1/categories"),
    await request.get("/api/v1/products"),
    await request.get(`/api/v1/products?q=${encodeURIComponent(number)}`),
    await request.get("/api/v1/price-ranges"),
    await request.post("/api/v1/enquiry-list/check", { data: { lines: [{ productId: 1, quantity: 1 }] } }),
    await request.get("/products"),
    await request.get("/shop-by-price"),
  ];
  const firstProduct = (await (await request.get("/api/v1/products")).json()).data.rows[0];
  if (firstProduct) publicResponses.push(await request.get(`/api/v1/products/${firstProduct.id}`));
  for (const res of publicResponses) {
    const body = await res.text();
    expect(body, res.url()).not.toContain(name);
    expect(body, res.url()).not.toContain(mobileDigits);
    expect(body, res.url()).not.toContain("Call after 6 pm");
  }
  expect((await request.get("/api/v1/admin/enquiries")).status()).toBe(401);
  expect((await request.get("/api/v1/admin/enquiries/export")).status()).toBe(401);

  // Owner: dashboard, search, detail.
  await logIn(page, OWNER.username, OWNER.password);
  await expect(page.getByRole("list", { name: "Summary" })).toContainText("New enquiries");
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "All enquiries" }).click();
  await page.getByLabel("Enquiry number or mobile").filter({ visible: true }).fill(mobileDigits.slice(-6));
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: number }).click();
  await expect(page.getByRole("heading", { name: `Enquiry ${number}` })).toBeVisible();
  await expect(page.getByRole("main")).toContainText(name);
  await expect(page.getByRole("main")).toContainText(`+91${mobileDigits}`);
  await expect(page.getByRole("main")).toContainText("Party return gifts");

  // Status and remark.
  await page.getByLabel("Status", { exact: true }).filter({ visible: true }).selectOption({ label: "Contacted" });
  await page.getByRole("button", { name: "Save status" }).click();
  await expect(page.getByText("Status saved.")).toBeVisible();
  await page.getByLabel("New remark (only staff see this)").fill("Called; sending photos on WhatsApp.");
  await page.getByRole("button", { name: "Add remark" }).click();
  await expect(page.getByText("Called; sending photos on WhatsApp.")).toBeVisible();
  await expect(page.getByRole("main")).toContainText("E2E Owner,");

  // The admin API sees the change; the export holds exactly the filtered enquiries.
  const list = await (await page.request.get(`/api/v1/admin/enquiries?q=${number}`)).json();
  expect(list.data.rows.map((r: { enquiryNumber: string; status: string }) => [r.enquiryNumber, r.status])).toEqual([[number, "contacted"]]);
  const csv = await (await page.request.get(`/api/v1/admin/enquiries/export?q=${number}`)).text();
  const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain(number);
  expect(lines[1]).toContain("Contacted");
  const none = await (await page.request.get(`/api/v1/admin/enquiries/export?q=${number}&status=closed`)).text();
  expect(none.replace(/^﻿/, "").trim().split("\r\n")).toHaveLength(1);
});
