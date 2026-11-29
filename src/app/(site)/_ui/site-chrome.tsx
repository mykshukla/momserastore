import Link from "next/link";
import { connection } from "next/server";
import { site } from "./styles";
import { db } from "@/db";
import { PAGES } from "@/modules/content/content";
import { getBusinessDetails } from "@/modules/settings/notifications";

const waLink = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;

/** Header contact entry (SRS 3.1 item 1). From Settings › Business details; nothing hardcoded. */
export async function HeaderContact() {
  await connection(); // settings are read on each request
  const b = await getBusinessDetails(db);
  if (!b.whatsapp && !b.phone) return null;
  return (
    <div className="flex flex-wrap gap-4 text-sm">
      {b.whatsapp && (
        <a href={waLink(b.whatsapp)} target="_blank" rel="noopener noreferrer" className={`${site.focus} font-medium text-green-800 hover:underline`}>
          WhatsApp us
        </a>
      )}
      {b.phone && (
        <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className={site.navLink}>
          Call {b.phone}
        </a>
      )}
    </div>
  );
}

/** Footer (SRS 3.1 item 9): contact details, quick links and policy pages. */
export async function FooterContent() {
  await connection();
  const b = await getBusinessDetails(db);
  const link = `${site.focus} hover:text-white hover:underline`;
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-3">
      <div>
        <p className="font-medium text-white">Mom&apos;s Era Store</p>
        <p>The Era of Care.</p>
        <address className="mt-3 space-y-1 not-italic">
          {b.address && <p className="whitespace-pre-line">{b.address}</p>}
          {b.phone && (
            <p>
              Phone:{" "}
              <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className={link}>
                {b.phone}
              </a>
            </p>
          )}
          {b.whatsapp && (
            <p>
              WhatsApp:{" "}
              <a href={waLink(b.whatsapp)} target="_blank" rel="noopener noreferrer" className={link}>
                {b.whatsapp}
              </a>
            </p>
          )}
          {b.email && (
            <p>
              Email:{" "}
              <a href={`mailto:${b.email}`} className={link}>
                {b.email}
              </a>
            </p>
          )}
        </address>
      </div>
      <nav aria-label="Quick links">
        <p className="font-medium text-white">Shop</p>
        <ul className="mt-2 space-y-1">
          {[
            ["/products", "All products"],
            ["/shop-by-price", "Shop by price"],
            ["/bulk-enquiry", "Bulk & return gifts"],
            ["/enquiry-list", "Enquiry List"],
            [PAGES.about.path, PAGES.about.title],
            [PAGES.contact.path, PAGES.contact.title],
          ].map(([href, label]) => (
            <li key={href}>
              <Link href={href} className={link}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label="Policies">
        <p className="font-medium text-white">Policies</p>
        <ul className="mt-2 space-y-1">
          {(["privacy", "terms", "shipping", "returns"] as const).map((k) => (
            <li key={k}>
              <Link href={PAGES[k].path} className={link}>
                {PAGES[k].title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
