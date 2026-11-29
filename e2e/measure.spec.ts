import { mkdir, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// S3.2: measured numbers, not assumptions. Each page is loaded twice in a fresh browser; the second
// load shows the cached server. Results go to test-results/measurements/<project>.json and are
// summarised in docs/performance.md. Budgets are loose on purpose: a local server, no real network.

test("measure load time, largest paint and page weight on key pages", async ({ browser }, testInfo) => {
  const probe = await (await browser.newContext()).newPage();
  const first = (await (await probe.request.get("/api/v1/products")).json()).data.rows[0];
  const pages = ["/", "/products", "/shop-by-price", "/category/stationery-school-supplies", ...(first ? [`/products/${first.slug}`] : []), "/enquiry-list"];
  const results: Record<string, unknown>[] = [];

  for (const path of pages) {
    for (const visit of ["first", "repeat"] as const) {
      const context = await browser.newContext({ ...testInfo.project.use });
      const page = await context.newPage();
      await page.goto(path, { waitUntil: "load" });
      await page.waitForLoadState("networkidle");
      const m = await page.evaluate(
        () =>
          new Promise<Record<string, number>>((resolve) => {
            let lcp = 0;
            new PerformanceObserver((list) => {
              for (const e of list.getEntries()) lcp = Math.max(lcp, e.startTime);
            }).observe({ type: "largest-contentful-paint", buffered: true });
            setTimeout(() => {
              const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
              const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
              resolve({
                serverMs: Math.round(nav.responseStart - nav.requestStart),
                domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
                loadMs: Math.round(nav.loadEventEnd),
                lcpMs: Math.round(lcp),
                requests: resources.length + 1,
                transferKb: Math.round((nav.transferSize + resources.reduce((s, r) => s + r.transferSize, 0)) / 1024),
                imageKb: Math.round(resources.filter((r) => r.initiatorType === "img").reduce((s, r) => s + r.transferSize, 0) / 1024),
              });
            }, 300);
          }),
      );
      results.push({ path, visit, ...m });
      await context.close();
    }
  }

  await mkdir("test-results/measurements", { recursive: true });
  await writeFile(`test-results/measurements/${testInfo.project.name}.json`, JSON.stringify(results, null, 2));
  console.log(`\n[measure] ${testInfo.project.name}\n${results.map((r) => JSON.stringify(r)).join("\n")}`);
  for (const r of results) {
    expect(r.lcpMs as number, `${r.path} LCP`).toBeLessThan(2500); // Google's "good" threshold
  }
});
