import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EnquiryListLink } from "./_ui/enquiry-buttons";
import { AnnouncementBar, FooterContent, MainNav } from "./_ui/site-chrome";
import { site } from "./_ui/styles";

// Header and footer for the public site, laid out as in the owner's design reference (D-020).
// Text, contact details and menu categories come from the database and stream in, so the rest of
// the page shell stays static.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className={`${site.focus} sr-only bg-white px-3 py-2 focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50`}>
        Skip to content
      </a>
      <Suspense fallback={null}>
        <AnnouncementBar />
      </Suspense>
      <header className="sticky top-0 z-10 border-b border-line bg-white">
        <div className={`${site.container} flex flex-wrap items-center gap-x-[18px] gap-y-2 py-3`}>
          <Link href="/" className={`${site.focus} flex flex-none items-center gap-2.5 rounded-full`}>
            {/* D-009 / D-019: the supplied logo, unchanged */}
            <Image src="/brand/momscare-logo.png" alt="Mom's Era Store" width={1254} height={1254} preload className="size-[42px] rounded-full" />
            <span className="flex flex-col leading-[1.05]" aria-hidden="true">
              <span className="font-serif text-2xl text-plum">Mom&apos;s Era</span>
              <span className="text-[11px] font-semibold uppercase tracking-[.12em] text-ember">The Era of Care.</span>
            </span>
          </Link>
          <nav aria-label="Main" className="order-last -mx-2 flex w-full gap-0.5 overflow-x-auto md:order-none md:mx-0 md:ml-2.5 md:w-auto md:min-w-0 md:flex-1 [scrollbar-width:none]">
            <Suspense fallback={null}>
              <MainNav />
            </Suspense>
          </nav>
          <div className="ml-auto flex flex-none items-center gap-2.5">
            <form role="search" action="/products" className="relative hidden xl:block">
              <label htmlFor="site-search" className="sr-only">
                Search products
              </label>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6f6478" strokeWidth="1.6" className="absolute left-[13px] top-3">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="site-search"
                name="q"
                type="search"
                placeholder="Search products…"
                className={`${site.focus} h-10 w-[min(260px,22vw)] min-w-[150px] rounded-full border border-line bg-soft pl-9 pr-3.5 text-sm`}
              />
            </form>
            <EnquiryListLink />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="w-full flex-1 focus:outline-none">
        {children}
      </main>
      <footer className="mt-6 bg-plum text-mist">
        <Suspense fallback={<div className={`${site.container} py-9`}>Mom&apos;s Era Store</div>}>
          <FooterContent />
        </Suspense>
      </footer>
    </>
  );
}
