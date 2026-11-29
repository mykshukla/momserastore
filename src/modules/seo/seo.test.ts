import { describe, expect, it } from "vitest";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { createCategory, setCategoryStatus } from "@/modules/catalogue/categories";
import { createProduct, setProductStatus } from "@/modules/catalogue/products";
import { excerpt, getSeoSettings, jsonLdScript, productJsonLd, sitemapEntries, updateSeoSettings } from "./seo";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("SEO helpers (SRS 9.4)", () => {
  it("makes a one-line description of at most 155 characters, cut at a word", () => {
    expect(excerpt("## Heading\nFirst line.\n\n- bullet")).toBe("Heading First line. bullet");
    const long = excerpt("word ".repeat(60))!;
    expect(long.length).toBeLessThanOrEqual(155);
    expect(long.endsWith("…")).toBe(true);
    expect(long).not.toMatch(/wor…$/);
    expect(excerpt(null)).toBeNull();
  });

  it("describes a product for search engines in INR, with its availability", () => {
    const ld = productJsonLd(
      {
        name: "Gel pen",
        slug: "gel-pen",
        sku: "GP-1",
        description: "Smooth </script> ink",
        sellingPrice: "10.00",
        availabilityStatus: "out_of_stock",
        images: [{ path: "products/a.webp", alt: "Pen" }],
      },
      "https://shop.example",
    );
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Gel pen",
      sku: "GP-1",
      image: ["https://shop.example/media/products/a.webp"],
      offers: { "@type": "Offer", priceCurrency: "INR", price: "10.00", availability: "https://schema.org/OutOfStock", url: "https://shop.example/products/gel-pen" },
    });
    expect(jsonLdScript(ld)).not.toContain("</script>");
  });

  it("lists only public pages in the sitemap", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const shown = await createCategory(tx, actor, { name: `Shown ${Math.random()}` });
      const hidden = await createCategory(tx, actor, { name: `Hidden ${Math.random()}` });
      const pub = await createProduct(tx, actor, { name: "Public pen", sellingPrice: "10", minimumQuantity: 1, categoryId: shown.id });
      await setProductStatus(tx, actor, pub.id, "published");
      const draft = await createProduct(tx, actor, { name: "Draft pen", sellingPrice: "10", minimumQuantity: 1, categoryId: shown.id });
      const inHidden = await createProduct(tx, actor, { name: "Hidden pen", sellingPrice: "10", minimumQuantity: 1, categoryId: hidden.id });
      await setProductStatus(tx, actor, inHidden.id, "published");
      await setCategoryStatus(tx, actor, hidden.id, "inactive");

      const urls = (await sitemapEntries(tx, "https://shop.example")).map((e) => e.url);
      expect(urls).toEqual(expect.arrayContaining(["https://shop.example/", "https://shop.example/products", "https://shop.example/about-us", `https://shop.example/products/${pub.slug}`, `https://shop.example/category/${shown.slug}`]));
      expect(urls).not.toContain(`https://shop.example/products/${draft.slug}`);
      expect(urls).not.toContain(`https://shop.example/products/${inHidden.slug}`);
      expect(urls).not.toContain(`https://shop.example/category/${hidden.slug}`);
      expect(urls.some((u) => u.includes("/admin") || u.includes("/enquiry"))).toBe(false);
    }));
});

describe("Settings › SEO and social", () => {
  it("stores the site description used for search and sharing; needs settings.seo", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      expect((await getSeoSettings(tx)).siteDescription.length).toBeGreaterThan(20);
      await updateSeoSettings(tx, actor, { siteDescription: "  Gifts, stationery and home essentials in Pune.  " });
      expect(await getSeoSettings(tx)).toEqual({ siteDescription: "Gifts, stationery and home essentials in Pune." });
      expect(await code(updateSeoSettings(tx, actor, { siteDescription: "x".repeat(161) }))).toBe("invalid");
      const manager = (await actorFor(tx, "Manager")).actor;
      expect(await code(updateSeoSettings(tx, manager, { siteDescription: "Something reasonable here." }))).toBe("forbidden");
    }));
});
