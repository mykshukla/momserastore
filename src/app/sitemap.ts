import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { db } from "@/db";
import { sitemapEntries } from "@/modules/seo/seo";

// SRS 9.4: every public page, built from the database on each request (never at build time).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return sitemapEntries(db);
}
