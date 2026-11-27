import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile();
} catch {
  // No .env file: DATABASE_URL must come from the real environment.
}

// Tests never touch the development database: same server, database "<name>_test".
const testUrl = process.env.TEST_DATABASE_URL ?? (process.env.DATABASE_URL ?? "").replace(/\/([^/?]+)(\?|$)/, "/$1_test$2");

// Business rules live in src/modules and are tested in Node, without a browser.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: { DATABASE_URL: testUrl },
    globalSetup: ["./src/db/test-global-setup.ts"],
    // One database, so test files run one at a time.
    fileParallelism: false,
  },
});
