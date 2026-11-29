import Link from "next/link";
import { site } from "../_ui/styles";
import { db } from "@/db";
import { getBusinessDetails } from "@/modules/settings/notifications";

/** Contact Us details (SRS 10): phone, WhatsApp and email from Settings › Business details. */
export async function ContactDetails() {
  const b = await getBusinessDetails(db);
  return (
    <section aria-labelledby="reach-us" className={`${site.card} max-w-prose space-y-2 p-4`}>
      <h2 id="reach-us" className={site.h2}>
        Reach us
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {b.phone && (
          <>
            <dt className="text-neutral-600">Phone</dt>
            <dd>
              <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className={site.link}>
                {b.phone}
              </a>
            </dd>
          </>
        )}
        {b.whatsapp && (
          <>
            <dt className="text-neutral-600">WhatsApp</dt>
            <dd>
              <a href={`https://wa.me/${b.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className={site.link}>
                {b.whatsapp}
              </a>
            </dd>
          </>
        )}
        {b.email && (
          <>
            <dt className="text-neutral-600">Email</dt>
            <dd>
              <a href={`mailto:${b.email}`} className={site.link}>
                {b.email}
              </a>
            </dd>
          </>
        )}
        {b.address && (
          <>
            <dt className="text-neutral-600">Address</dt>
            <dd className="whitespace-pre-line">{b.address}</dd>
          </>
        )}
      </dl>
      <p className="text-sm">
        Want prices for several products?{" "}
        <Link href="/products" className={site.link}>
          Build an Enquiry List
        </Link>{" "}
        or send a{" "}
        <Link href="/bulk-enquiry" className={site.link}>
          bulk enquiry
        </Link>
        .
      </p>
    </section>
  );
}
