import Link from "next/link";
import { ui } from "../../_ui/styles";
import { requireAdmin } from "@/modules/auth/next";

export const instant = false;

export default async function NoAccessPage() {
  await requireAdmin();
  return (
    <div className={ui.card}>
      <h1 className={ui.h1}>You don&apos;t have access to that page</h1>
      <p className="mt-2 text-sm text-neutral-700">Ask the store owner to give your role this permission.</p>
      <Link href="/admin" className={`${ui.link} mt-4 inline-block text-sm`}>
        Back to dashboard
      </Link>
    </div>
  );
}
