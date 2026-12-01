import Link from "next/link";
import { connection } from "next/server";
import { site } from "./styles";
import * as data from "../_data";
import { rupees } from "@/modules/catalogue/format";
import { PAGES } from "@/modules/content/content";

const waLink = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;
const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/**
 * The thin bar above the header. Its text is from Content › Home page; the minimum enquiry value
 * comes from Settings › Enquiry rules (never typed in). Also the header contact entry (SRS 3.1 item 1).
 */
export async function AnnouncementBar() {
  await connection(); // settings are read on each request
  const [home, rules, b] = await Promise.all([data.home(), data.enquiryRules(), data.business()]);
  const parts = [home.announcement, rules.movEnabled ? `Minimum enquiry ${rupees(rules.movAmount)}` : ""].filter(Boolean);
  if (parts.length === 0 && !b.whatsapp && !b.phone) return null;
  const link = `${site.focus} font-semibold text-white underline underline-offset-2`;
  return (
    <div className="bg-grape px-4 py-[7px] text-center text-[13px] text-white">
      {parts.join(" · ")}
      {(b.whatsapp || b.phone) && (
        <span className="ml-2 inline-flex flex-wrap justify-center gap-3">
          {b.whatsapp && (
            <a href={waLink(b.whatsapp)} target="_blank" rel="noopener noreferrer" className={link}>
              WhatsApp us
            </a>
          )}
          {b.phone && (
            <a href={telLink(b.phone)} className={link}>
              Call {b.phone}
            </a>
          )}
        </span>
      )}
    </div>
  );
}

/** Main menu: All products, the first two top-level categories (from the database), bulk orders. */
export async function MainNav() {
  await connection();
  const categories = (await data.categories()).slice(0, 2);
  const items: [string, string][] = [["/products", "All products"], ...categories.map((c): [string, string] => [`/category/${c.slug}`, c.name]), ["/bulk-enquiry", "Bulk orders"]];
  return (
    <>
      {items.map(([href, label]) => (
        <Link key={href} href={href} className={`${site.focus} whitespace-nowrap px-2.5 py-2 text-sm font-semibold text-ink hover:text-grape`}>
          {label}
        </Link>
      ))}
    </>
  );
}

/** Footer (SRS 3.1 item 9): contact details, quick links and policy pages. */
export async function FooterContent() {
  await connection();
  const b = await data.business();
  const link = `${site.focus} text-mist hover:text-white hover:underline`;
  const col = "flex flex-col gap-1.5";
  return (
    <div className={`${site.container} grid gap-6 py-9 text-sm sm:grid-cols-2 lg:grid-cols-4`}>
      <div className={col}>
        <span className="font-serif text-2xl text-white">Mom&apos;s Era</span>
        <span className="text-xs font-semibold uppercase tracking-[.12em] text-peach-soft">The Era of Care.</span>
        {b.address && <address className="mt-2 whitespace-pre-line not-italic">{b.address}</address>}
      </div>
      <nav aria-label="Shop" className={col}>
        <strong className="text-white">Shop</strong>
        <Link href="/products" className={link}>
          All products
        </Link>
        <Link href="/shop-by-price" className={link}>
          Shop by price
        </Link>
        <Link href="/bulk-enquiry" className={link}>
          Bulk &amp; return gifts
        </Link>
        <Link href="/enquiry-list" className={link}>
          Enquiry List
        </Link>
      </nav>
      <nav aria-label="Help" className={col}>
        <strong className="text-white">Help</strong>
        {(["about", "contact", "shipping", "returns"] as const).map((k) => (
          <Link key={k} href={PAGES[k].path} className={link}>
            {PAGES[k].title}
          </Link>
        ))}
      </nav>
      <div className={col}>
        <strong className="text-white">Talk to us</strong>
        {b.whatsapp && (
          <a href={waLink(b.whatsapp)} target="_blank" rel="noopener noreferrer" className={link}>
            WhatsApp {b.whatsapp}
          </a>
        )}
        {b.phone && (
          <a href={telLink(b.phone)} className={link}>
            Phone {b.phone}
          </a>
        )}
        {b.email && (
          <a href={`mailto:${b.email}`} className={link}>
            {b.email}
          </a>
        )}
        <Link href={PAGES.privacy.path} className={link}>
          {PAGES.privacy.title}
        </Link>
        <Link href={PAGES.terms.path} className={link}>
          {PAGES.terms.title}
        </Link>
      </div>
    </div>
  );
}
