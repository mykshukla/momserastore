import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EnquiryListLink } from "./_ui/enquiry-buttons";
import { FooterContent, HeaderContact } from "./_ui/site-chrome";
import { site } from "./_ui/styles";

// Header and footer for the public site. Contact details come from Settings › Business details
// and stream in, so the rest of the page shell stays static.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className={`${site.focus} sr-only bg-white px-3 py-2 focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50`}>
        Skip to content
      </a>
      <header className="border-b border-brand-blush bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <Link href="/" className={`block w-48 sm:w-56 ${site.focus}`}>
            {/* D-009: the horizontal logo, exactly as supplied */}
            <Image src="/brand/logo-new.png" alt="Mom's Era Store" width={640} height={80} preload className="h-auto w-full" />
          </Link>
          <Suspense fallback={null}>
            <HeaderContact />
          </Suspense>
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
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none">
        {children}
      </main>
      <footer className="mt-8 bg-brand-deep-purple text-sm text-purple-100">
        <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8">Mom&apos;s Era Store</div>}>
          <FooterContent />
        </Suspense>
      </footer>
    </>
  );
}
