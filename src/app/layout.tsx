import type { Metadata } from "next";
import { DM_Serif_Display, Figtree } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/modules/seo/seo";

// Fonts from the owner's design reference (D-020): Figtree for text, DM Serif Display for headings.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", weight: "400", style: ["normal", "italic"], subsets: ["latin"] });

// Each public page sets its own title, description, canonical link and sharing tags (S3.2).
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Mom's Era Store", template: "%s | Mom's Era Store" },
  description: "The Era of Care.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${dmSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
