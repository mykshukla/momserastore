import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inRollback } from "@/db/test-utils";
import { AppError } from "@/modules/auth/errors";
import { actorFor } from "@/modules/auth/test-fixtures";
import { localStorage } from "@/modules/media/storage";
import { pngBytes, upload } from "@/modules/media/test-fixtures";
import { getHomeContent, getPage, PAGES, parseBody, removeHeroImage, setHeroImage, updateHomeContent, updatePage } from "./content";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

const home = {
  heroHeadline: "Gifts for every celebration",
  heroText: "Pens to pressure cookers.",
  bulkTitle: "Ordering for an event?",
  bulkText: "Tell us how many you need.",
  whyTitle: "Why shop with us",
  whyPoints: "Hand-picked products\nFriendly help on WhatsApp\n\n",
};

describe("editable content (SRS 3.1, 6.4)", () => {
  it("starts with seeded home content and all six pages", () =>
    inRollback(async (tx) => {
      await actorFor(tx, "Owner"); // seeds
      expect((await getHomeContent(tx)).heroHeadline.length).toBeGreaterThan(0);
      for (const slug of Object.keys(PAGES) as (keyof typeof PAGES)[]) {
        const p = await getPage(tx, slug);
        expect(p.title, slug).toBe(PAGES[slug].title);
        expect(p.body.length, slug).toBeGreaterThan(0);
      }
    }));

  it("the owner changes every home page text and every page, without a code change", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      await updateHomeContent(tx, actor, home);
      expect(await getHomeContent(tx)).toMatchObject({ ...home, whyPoints: ["Hand-picked products", "Friendly help on WhatsApp"] });
      for (const slug of Object.keys(PAGES) as (keyof typeof PAGES)[]) {
        await updatePage(tx, actor, slug, { title: `New ${slug}`, body: `Body of ${slug}` });
        expect(await getPage(tx, slug)).toMatchObject({ title: `New ${slug}`, body: `Body of ${slug}` });
      }
    }));

  it("needs content.edit, refuses empty required text and unknown pages", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const staff = (await actorFor(tx, "Catalogue staff")).actor;
      expect(await code(updateHomeContent(tx, staff, home))).toBe("forbidden");
      expect(await code(updatePage(tx, staff, "about", { title: "x", body: "y" }))).toBe("forbidden");
      expect(await code(updateHomeContent(tx, actor, { ...home, heroHeadline: " " }))).toBe("invalid");
      expect(await code(updatePage(tx, actor, "about", { title: "About", body: "" }))).toBe("invalid");
      expect(await code(updatePage(tx, actor, "careers" as never, { title: "x", body: "y" }))).toBe("invalid");
    }));

  it("uploads and removes the hero image with alt text", () =>
    inRollback(async (tx) => {
      const { actor } = await actorFor(tx, "Owner");
      const storage = localStorage(await mkdtemp(path.join(tmpdir(), "media-")));
      await setHeroImage(tx, storage, actor, upload("hero.png", "image/png", await pngBytes(1200, 600)), "Gift boxes on a table");
      const img = (await getHomeContent(tx)).heroImage!;
      expect(img).toMatchObject({ path: expect.stringMatching(/^content\//), alt: "Gift boxes on a table" });
      expect(await storage.get(img.path)).not.toBeNull();
      await removeHeroImage(tx, storage, actor);
      expect((await getHomeContent(tx)).heroImage).toBeNull();
      expect(await storage.get(img.path)).toBeNull();
    }));
});

describe("page text format", () => {
  it("turns blank-line paragraphs, ## headings and - bullets into blocks, never HTML", () => {
    expect(parseBody("## Delivery\nWe deliver locally.\nSame day.\n\n- Pens\n- Bags\n\n<b>hi</b>")).toEqual([
      { type: "heading", text: "Delivery" },
      { type: "paragraph", text: "We deliver locally.\nSame day." },
      { type: "list", items: ["Pens", "Bags"] },
      { type: "paragraph", text: "<b>hi</b>" },
    ]);
  });
});
