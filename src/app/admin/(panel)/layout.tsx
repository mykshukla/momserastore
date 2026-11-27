import type { Metadata } from "next";
import { Sidebar } from "../_ui/sidebar";
import { requireAdmin } from "@/modules/auth/next";

export const metadata: Metadata = { title: "Admin · Mom's Era Store", robots: { index: false } };
// Every admin request reads the session cookie and checks it fresh; instant navigation is not needed here.
export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  // Pages check their own permission too: a layout check alone is not enough (CLAUDE.md rule 9).
  const actor = await requireAdmin();
  return (
    <div className="flex flex-1 flex-col bg-brand-blush md:flex-row">
      <Sidebar actor={actor} />
      <main className="flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
