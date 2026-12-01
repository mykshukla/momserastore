import { z } from "zod";
import type { DbOrTx } from "@/db";
import { writeAudit } from "@/modules/audit/audit";
import { assertCan } from "@/modules/auth/access";
import { AppError } from "@/modules/auth/errors";
import type { AdminActor } from "@/modules/auth/session";
import { parse } from "@/modules/catalogue/input";
import { processImage, type Upload } from "@/modules/media/images";
import type { Storage } from "@/modules/media/storage";
import { readKeys, writeKeys } from "@/modules/settings/store";

// Visible business text lives in the database (CLAUDE.md rule 10), edited under Content.

/** The six editable pages and their web addresses (SRS 10). */
export const PAGES = {
  about: { title: "About Us", path: "/about-us" },
  contact: { title: "Contact Us", path: "/contact-us" },
  privacy: { title: "Privacy Policy", path: "/privacy-policy" },
  terms: { title: "Terms & Conditions", path: "/terms" },
  shipping: { title: "Shipping & Delivery", path: "/shipping-delivery" },
  returns: { title: "Return & Cancellation", path: "/return-cancellation" },
} as const;
export type PageSlug = keyof typeof PAGES;
export const pageForPath = (path: string) => (Object.entries(PAGES).find(([, p]) => p.path === path)?.[0] as PageSlug | undefined) ?? null;

export type HomeContent = {
  /** Thin bar above the header. The minimum enquiry value is added from Settings, never typed here. */
  announcement?: string;
  /** Small label above the headline. */
  heroKicker?: string;
  /** Words between *stars* are shown in italic purple. */
  heroHeadline: string;
  heroText: string;
  heroImage: { path: string; alt: string } | null;
  bulkTitle: string;
  bulkText: string;
  whyTitle: string;
  whyPoints: string[];
};

const HOME = "content.home";
const pageKey = (slug: PageSlug) => `content.page.${slug}`;

export async function getHomeContent(db: DbOrTx) {
  const home = (await readKeys(db, [HOME]))(HOME) as HomeContent;
  return { ...home, announcement: home.announcement ?? "", heroKicker: home.heroKicker ?? "" };
}

export async function getPage(db: DbOrTx, slug: PageSlug) {
  return (await readKeys(db, [pageKey(slug)]))(pageKey(slug)) as { title: string; body: string };
}

const text = (label: string, max: number) => z.string().trim().min(1, `${label}: please write something.`).max(max, `${label}: up to ${max} characters.`);

const optional = (label: string, max: number) => z.string().trim().max(max, `${label}: up to ${max} characters.`).default("");

const homeSchema = z.object({
  announcement: optional("Top bar", 160),
  heroKicker: optional("Label above the headline", 60),
  heroHeadline: text("Banner headline", 120),
  heroText: text("Banner text", 400),
  bulkTitle: text("Bulk section title", 120),
  bulkText: text("Bulk section text", 600),
  whyTitle: text("Why section title", 120),
  whyPoints: z
    .string()
    .transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean))
    .refine((a) => a.length >= 1 && a.length <= 8, "Why section: 1 to 8 points, one per line.")
    .refine((a) => a.every((p) => p.length <= 150), "Why section: each point up to 150 characters."),
});

export async function updateHomeContent(db: DbOrTx, actor: AdminActor, input: z.input<typeof homeSchema>) {
  assertCan(actor, "content.edit");
  const data = parse(homeSchema, input);
  const before = await getHomeContent(db);
  await writeKeys(db, actor, { [HOME]: { ...before, ...data } });
  await writeAudit(db, { actorAdminId: actor.id, action: "content.home", entityType: "content", entityId: "home", before, after: data });
}

const pageSchema = z.object({ title: text("Title", 100), body: text("Page text", 20000) });

export async function updatePage(db: DbOrTx, actor: AdminActor, slug: PageSlug, input: z.input<typeof pageSchema>) {
  assertCan(actor, "content.edit");
  if (!(slug in PAGES)) throw new AppError("invalid", "Unknown page.");
  const data = parse(pageSchema, input);
  const before = await getPage(db, slug);
  await writeKeys(db, actor, { [pageKey(slug)]: data });
  await writeAudit(db, { actorAdminId: actor.id, action: "content.page", entityType: "content", entityId: slug, before: { title: before.title }, after: { title: data.title } });
}

export async function setHeroImage(db: DbOrTx, storage: Storage, actor: AdminActor, file: Upload, alt: string) {
  assertCan(actor, "content.edit");
  const altText = alt.trim();
  if (altText.length < 1 || altText.length > 200) throw new AppError("invalid", "Describe the image in 1 to 200 characters (alt text).");
  const image = await processImage(file);
  const key = await storage.put("content", image.bytes, image.extension);
  const before = await getHomeContent(db);
  try {
    await writeKeys(db, actor, { [HOME]: { ...before, heroImage: { path: key, alt: altText } } });
    await writeAudit(db, { actorAdminId: actor.id, action: "content.hero_image", entityType: "content", entityId: "home", after: { alt: altText } });
  } catch (e) {
    await storage.delete(key);
    throw e;
  }
  if (before.heroImage) await storage.delete(before.heroImage.path);
}

export async function removeHeroImage(db: DbOrTx, storage: Storage, actor: AdminActor) {
  assertCan(actor, "content.edit");
  const before = await getHomeContent(db);
  if (!before.heroImage) return;
  await writeKeys(db, actor, { [HOME]: { ...before, heroImage: null } });
  await writeAudit(db, { actorAdminId: actor.id, action: "content.hero_image_remove", entityType: "content", entityId: "home" });
  await storage.delete(before.heroImage.path);
}

// ---------- Page text: plain text with a tiny format, so no HTML is ever stored or rendered ----------

export type Block = { type: "heading"; text: string } | { type: "paragraph"; text: string } | { type: "list"; items: string[] };

/** Blank line = new paragraph, "## " = heading, "- " lines = bullet list. */
export function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.replace(/\r\n/g, "\n").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    let para: string[] = [];
    const flush = () => {
      if (para.length) blocks.push({ type: "paragraph", text: para.join("\n") });
      para = [];
    };
    for (const line of lines) {
      if (line.startsWith("## ")) {
        flush();
        blocks.push({ type: "heading", text: line.slice(3).trim() });
      } else if (line.startsWith("- ")) {
        flush();
        const last = blocks.at(-1);
        if (last?.type === "list") last.items.push(line.slice(2).trim());
        else blocks.push({ type: "list", items: [line.slice(2).trim()] });
      } else para.push(line);
    }
    flush();
  }
  return blocks;
}
