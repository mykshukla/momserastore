import { expect, test } from "@playwright/test";
import { logIn, logOut, OWNER } from "./fixtures";

const ADMIN_PAGES = [
  "/admin",
  "/admin/administrator/users",
  "/admin/administrator/users/1",
  "/admin/administrator/roles",
  "/admin/administrator/rights",
  "/admin/administrator/activity-log",
  "/admin/administrator/login-history",
  "/admin/catalogue/products",
  "/admin/catalogue/products/new",
  "/admin/catalogue/products/1",
  "/admin/catalogue/categories",
  "/admin/catalogue/categories/1",
  "/admin/settings/enquiry-rules",
  "/admin/settings/notifications",
  "/admin/settings/business",
  "/admin/settings/price-ranges",
  "/admin/settings/security",
  "/admin/content/home",
  "/admin/content/pages",
  "/admin/content/pages/about",
  "/admin/enquiries",
  "/admin/enquiries/1",
  "/admin/change-password",
];

test("admin pages send a visitor without login to the login page (SRS 12)", async ({ page }) => {
  for (const path of ADMIN_PAGES) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login$/);
  }
});

test("POST /api/v1/admin/login with a wrong password is refused with the JSON envelope", async ({ request }) => {
  const res = await request.post("/api/v1/admin/login", { data: { username: OWNER.username, password: "wrong password" } });
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ ok: false, error: { code: "invalid_credentials", message: "Wrong username or password." } });
});

test("a wrong password shows an error and does not log in", async ({ page }) => {
  await logIn(page, OWNER.username, "not the password", { expectSuccess: false });
  await expect(page.getByText("Wrong username or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("owner adds a staff user; staff must change the temporary password and sees only what the role allows", async ({
  page,
  browser,
}, testInfo) => {
  const username = `amit-${testInfo.project.name}`;

  // Owner creates the user.
  await logIn(page, OWNER.username, OWNER.password);
  await expect(page.getByRole("heading", { name: "Welcome, E2E Owner" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Admin" });
  await nav.getByRole("link", { name: "Users" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Amit");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Role").selectOption({ label: "Enquiry staff" });
  await page.getByRole("button", { name: "Add user" }).click();
  const temporary = (await page.locator("output").textContent())!.trim();
  expect(temporary).toMatch(/^[A-Za-z0-9]{14}$/);
  await logOut(page);

  // Staff logs in with the temporary password and is made to change it.
  const staff = await (await browser.newContext()).newPage();
  await logIn(staff, username, temporary);
  await expect(staff).toHaveURL(/\/admin\/change-password$/);
  await staff.goto("/admin/administrator/users");
  await expect(staff).toHaveURL(/\/admin\/change-password$/);
  await staff.getByLabel("Current password").fill(temporary);
  await staff.getByLabel("New password", { exact: true }).fill("amit new password 1");
  await staff.getByLabel("New password again").fill("amit new password 1");
  await staff.getByRole("button", { name: "Save new password" }).click();
  await expect(staff.getByRole("heading", { name: "Welcome, Amit" })).toBeVisible();

  // Enquiry staff has no Administrator menu, and the server refuses the page when typed in.
  await expect(staff.getByRole("navigation", { name: "Admin" }).getByText("Administrator")).toHaveCount(0);
  await staff.goto("/admin/administrator/users");
  await expect(staff).toHaveURL(/\/admin\/no-access$/);

  // Owner deactivates the staff user: the staff session ends at once.
  await logIn(page, OWNER.username, OWNER.password);
  await page.goto("/admin/administrator/users");
  await page.getByRole("row").filter({ hasText: username }).getByRole("link", { name: "Amit" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Deactivate user" }).click();
  await expect(page.getByText("User deactivated and signed out.")).toBeVisible();
  await staff.goto("/admin");
  await expect(staff).toHaveURL(/\/admin\/login$/);
});
