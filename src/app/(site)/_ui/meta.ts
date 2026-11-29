import type { Metadata } from "next";

const SITE = "Mom's Era Store";
// D-009: the transparent square logo is the default image when a page is shared.
const LOGO = { url: "/brand/logo-1024x1024-transparent.png", width: 1024, height: 1024, alt: SITE };

/** Title, description, canonical link and sharing tags for one public page (SRS 9.4). */
export function pageMeta(m: { title: string; description: string; path: string; image?: { url: string; alt: string }; noindex?: boolean }): Metadata {
  const images = [m.image ?? LOGO];
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: m.path },
    openGraph: { title: m.title, description: m.description, url: m.path, siteName: SITE, type: "website", locale: "en_IN", images },
    twitter: { card: m.image ? "summary_large_image" : "summary", title: m.title, description: m.description, images: images.map((i) => i.url) },
    ...(m.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
