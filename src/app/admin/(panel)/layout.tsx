import type { Metadata } from "next";
import { Sidebar } from "../_ui/sidebar";
import { requireAdmin } from "@/modules/auth/next";

export const metadata: Metadata = { title: { absolute: "Admin · Mom's Era Store" }, robots: { index: false } };
// Every admin request reads the session cookie and checks it fresh; instant navigation is not needed here.
export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  // Pages check their own permission too: a layout check alone is not enough (CLAUDE.md rule 9).
  const actor = await requireAdmin();
  return (
    <div className="flex flex-1 flex-col bg-brand-blush md:flex-row">
      <a href="#main" className="sr-only bg-white px-3 py-2 focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50">
        Skip to content
      </a>
      <Sidebar actor={actor} />
      <main id="main" tabIndex={-1} className="flex-1 p-4 focus:outline-none sm:p-6">
        {children}
      </main>
    </div>
  );
}
