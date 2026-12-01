import type { Metadata } from "next";
import { notFound } from "next/navigation";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";
import { RichText } from "../_ui/rich-text";
import { ContactDetails } from "./contact-details";
import { site } from "../_ui/styles";
import { PAGES, pageForPath } from "@/modules/content/content";
import { excerpt } from "@/modules/seo/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const slug = pageForPath(`/${(await params).page}`);
  if (!slug) return { title: "Not found", robots: { index: false } };
  const p = await data.page(slug);
  return pageMeta({ title: p.title, description: excerpt(p.body) ?? p.title, path: PAGES[slug].path });
}

/** About Us, Contact Us and the four policy pages (SRS 10). Text is edited under Content › Pages. */
export default async function ContentPage({ params }: PageProps<"/[page]">) {
  const slug = pageForPath(`/${(await params).page}`);
  if (!slug) notFound();
  const page = await data.page(slug);
  return (
    <article className="mx-auto max-w-3xl space-y-5 px-5 pb-14 pt-8">
      <h1 className={site.h1}>{page.title}</h1>
      <RichText body={page.body} />
      {slug === "contact" && <ContactDetails />}
    </article>
  );
}
