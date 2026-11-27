import { defineConfig } from "vitest/config";

// Business rules live in src/modules and are tested in Node, without a browser.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
