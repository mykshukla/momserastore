import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { PUBLIC_CACHE_TAG } from "@/modules/api/public-cache";
import {
  getPublicCategory,
  getPublicProduct,
  listPublicCategories,
  listPublicPriceRanges,
  listPublicProducts,
  type PublicProductFilters,
} from "@/modules/catalogue/public";
import { getHomeContent, getPage, type PageSlug } from "@/modules/content/content";
import { getSeoSettings } from "@/modules/seo/seo";
import { getEnquiryRules } from "@/modules/settings/enquiry-rules";
import { getBusinessDetails } from "@/modules/settings/notifications";

// Cached reads for the public pages (SRS 9.2). Every entry carries one tag, cleared after any admin
// change (publicDataChanged), so a cached page is never older than the last change. Enquiry checks
// and submissions never use these: they always read the database directly.
// shortcut: the cache is in each server's memory; with several servers, add a shared cache handler (S3.3).

function mark() {
  cacheLife("hours");
  cacheTag(PUBLIC_CACHE_TAG);
}

export async function products(f: PublicProductFilters) {
  "use cache";
  mark();
  return listPublicProducts(db, f);
}

export async function productBySlug(slug: string) {
  "use cache";
  mark();
  return getPublicProduct(db, { slug });
}

export async function categoryBySlug(slug: string) {
  "use cache";
  mark();
  return getPublicCategory(db, slug);
}

export async function categories() {
  "use cache";
  mark();
  return listPublicCategories(db);
}

export async function priceRanges() {
  "use cache";
  mark();
  return listPublicPriceRanges(db);
}

export async function business() {
  "use cache";
  mark();
  return getBusinessDetails(db);
}

export async function blockedAvailability() {
  "use cache";
  mark();
  return (await getEnquiryRules(db)).blockedAvailability;
}

export async function home() {
  "use cache";
  mark();
  return getHomeContent(db);
}

export async function page(slug: PageSlug) {
  "use cache";
  mark();
  return getPage(db, slug);
}

export async function seo() {
  "use cache";
  mark();
  return getSeoSettings(db);
}

export async function enquiryRules() {
  "use cache";
  mark();
  return getEnquiryRules(db);
}
