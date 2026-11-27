import { defineConfig, devices } from "@playwright/test";

try {
  process.loadEnvFile();
} catch {
  // No .env file: DATABASE_URL must come from the real environment.
}

// E2E runs against its own database, rebuilt every run, and its own production server on port 3100,
// so it never touches development data or a dev server you have open.
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? (process.env.DATABASE_URL ?? "").replace(/\/([^/?]+)(\?|$)/, "/$1_e2e$2");
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Projects share one database, so run files one at a time.
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}` },
  // Phone and desktop from the start; tablet and full width checks come in S3.2.
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/admin/login`,
    env: { DATABASE_URL: E2E_DATABASE_URL, MEDIA_DIR: "storage/e2e-media" },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
