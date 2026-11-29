import type { MetadataRoute } from "next";
import { siteUrl } from "@/modules/seo/seo";

// SRS 9.4. Admin, API and the visitor's own Enquiry List and form are not for search engines.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/enquiry-list", "/enquiry"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
