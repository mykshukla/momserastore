import Image from "next/image";
import Link from "next/link";
import { EnquiryListLink } from "./_ui/enquiry-buttons";
import { site } from "./_ui/styles";

// Header and footer for the public site. Contact details, WhatsApp and policy links come from
// settings in S3.1.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-brand-blush bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className={`block w-48 sm:w-56 ${site.focus}`}>
            {/* D-009: the horizontal logo, exactly as supplied */}
            <Image src="/brand/logo-new.png" alt="Mom's Era Store" width={640} height={80} preload className="h-auto w-full" />
          </Link>
          <nav aria-label="Main" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
            <Link href="/products" className={site.navLink}>
              All products
            </Link>
            <Link href="/shop-by-price" className={site.navLink}>
              Shop by price
            </Link>
            <Link href="/bulk-enquiry" className={site.navLink}>
              Bulk &amp; return gifts
            </Link>
            <EnquiryListLink />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <footer className="mt-8 bg-brand-deep-purple text-sm text-purple-100">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <p className="font-medium text-white">Mom&apos;s Era Store</p>
          <p>The Era of Care.</p>
        </div>
      </footer>
    </>
  );
}
