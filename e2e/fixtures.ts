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
