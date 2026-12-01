import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";
import { site } from "../_ui/styles";
import { BulkEnquiryForm } from "./bulk-form";

export const instant = false;
export const metadata: Metadata = pageMeta({
  title: "Bulk and return-gift enquiry",
  description: "Buying for a party, school or office? Tell Mom's Era Store what you need and how many.",
  path: "/bulk-enquiry",
});

/** SRS 4.5: a separate form for bulk and return-gift needs. It creates an enquiry only. Layout from the design (D-020). */
export default async function BulkEnquiryPage() {
  await connection(); // settings are read on each request
  const [home, business] = await Promise.all([data.home(), data.business()]);
  return (
    <div className="mx-auto grid max-w-[1080px] items-start gap-9 px-5 pb-14 pt-6 md:grid-cols-2">
      <div className="flex flex-col gap-3.5">
        <span className={site.kicker}>Bulk &amp; return gifts</span>
        <h1 className="font-serif text-[42px] font-normal leading-[1.05] text-plum">Return gifts your guests will actually use</h1>
        <p className="text-muted-dark">
          Share a few details and we&apos;ll send options within your budget on WhatsApp. The minimum order value for bulk orders is discussed with you directly.
        </p>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[20px]">
          {home.heroImage ? (
            <Image src={`/media/${home.heroImage.path}`} alt={home.heroImage.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          ) : (
            <span className="placeholder-stripes absolute inset-0" />
          )}
        </div>
      </div>
      <BulkEnquiryForm storeWhatsapp={business.whatsapp} />
    </div>
  );
}
