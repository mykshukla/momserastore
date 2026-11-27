import { ui } from "../_ui/styles";
import { requireAdmin } from "@/modules/auth/next";

export const instant = false;

// Placeholder. The SRS 6.1 dashboard (counts and quick links) is built in S2.3.
export default async function DashboardPage() {
  const actor = await requireAdmin();
  return (
    <div className={ui.card}>
      <h1 className={ui.h1}>Welcome, {actor.displayName}</h1>
      <p className="mt-2 text-sm text-neutral-700">You are logged in as {actor.roleName}.</p>
    </div>
  );
}
