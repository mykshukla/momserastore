import { notFound } from "next/navigation";
import { RichText } from "../_ui/rich-text";
import { ContactDetails } from "./contact-details";
import { site } from "../_ui/styles";
import { db } from "@/db";
import { getPage, pageForPath } from "@/modules/content/content";

export const instant = false;

/** About Us, Contact Us and the four policy pages (SRS 10). Text is edited under Content › Pages. */
export default async function ContentPage({ params }: PageProps<"/[page]">) {
  const slug = pageForPath(`/${(await params).page}`);
  if (!slug) notFound();
  const page = await getPage(db, slug);
  return (
    <article className="space-y-5">
      <h1 className={site.h1}>{page.title}</h1>
      <RichText body={page.body} />
      {slug === "contact" && <ContactDetails />}
    </article>
  );
}
