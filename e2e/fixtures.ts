import { expect, type Page } from "@playwright/test";

// Test-only values for the throwaway e2e database (created fresh on every run by global-setup.ts).
export const OWNER = { username: "e2e-owner", password: "e2e owner password 1" };

export async function logIn(page: Page, username: string, password: string, { expectSuccess = true } = {}) {
  await page.goto("/admin/login");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  // A successful login does a full page load away from the login page.
  if (expectSuccess) await page.waitForURL((url) => !url.pathname.endsWith("/admin/login"));
}

export async function logOut(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
}

/** Sidebar menus start closed (D-021): open one, then click a link in it. */
export async function goTo(page: Page, menu: string, link: string) {
  const nav = page.getByRole("navigation", { name: "Admin" });
  const group = nav.locator("details").filter({ has: page.locator("summary", { hasText: menu }) });
  if (!(await group.evaluate((d: HTMLDetailsElement) => d.open))) await group.locator("summary").click();
  await group.getByRole("link", { name: link, exact: true }).click();
}

/** Opens an "+ Add …" panel at the top of a list page (D-021). */
export async function openAdd(page: Page, label: string) {
  const panel = page.locator("details").filter({ has: page.locator("summary", { hasText: label }) });
  if (!(await panel.evaluate((d: HTMLDetailsElement) => d.open))) await panel.locator("summary").click();
}
