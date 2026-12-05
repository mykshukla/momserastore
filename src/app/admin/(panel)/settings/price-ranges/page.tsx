import {
  createPriceRangeAction,
  deletePriceRangeAction,
  movePriceRangeAction,
  setPriceRangeStatusAction,
  updatePriceRangeAction,
} from "../../../settings-actions";
import { ActionForm } from "../../../_ui/action-form";
import { AddPanel } from "../../../_ui/data-table";
import { ui } from "../../../_ui/styles";
import { db } from "@/db";
import { requireAdmin } from "@/modules/auth/next";
import { listPriceRanges } from "@/modules/settings/price-ranges";

export const instant = false;

function RangeFields({ id, r }: { id: string; r?: { label: string; tagline: string | null; minPrice: string; maxPrice: string | null } }) {
  return (
    <>
      <div>
        <label htmlFor={`min-${id}`} className={ui.label}>
          From (₹)
        </label>
        <input id={`min-${id}`} name="minPrice" required inputMode="decimal" defaultValue={r?.minPrice} className={ui.input} />
      </div>
      <div>
        <label htmlFor={`max-${id}`} className={ui.label}>
          To (₹, blank = no limit)
        </label>
        <input id={`max-${id}`} name="maxPrice" inputMode="decimal" defaultValue={r?.maxPrice ?? ""} className={ui.input} />
      </div>
      <div>
        <label htmlFor={`label-${id}`} className={ui.label}>
          Label (optional)
        </label>
        <input id={`label-${id}`} name="label" maxLength={40} defaultValue={r?.label} placeholder="Made from the prices" className={ui.input} />
      </div>
      <div>
        <label htmlFor={`tagline-${id}`} className={ui.label}>
          Line above it (optional)
        </label>
        <input id={`tagline-${id}`} name="tagline" maxLength={40} defaultValue={r?.tagline ?? ""} placeholder="e.g. Little treats" className={ui.input} />
      </div>
    </>
  );
}

/** Settings › Price ranges (SRS 3.3): the Shop by Price buttons. No upper price limit anywhere. */
export default async function PriceRangesPage() {
  const actor = await requireAdmin("settings.price_ranges");
  const ranges = await listPriceRanges(db, actor);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className={ui.h1}>Price ranges</h1>
        <AddPanel label="Add range">
          <ActionForm action={createPriceRangeAction} submitLabel="Save range" resetOnSuccess className="grid gap-3 sm:grid-cols-5 sm:items-end">
            <RangeFields id="new" />
          </ActionForm>
        </AddPanel>
      </div>
      <p className="text-sm text-neutral-700">Shown on the home page and on Shop by price, in this order. Leave &quot;To&quot; blank for &quot;and above&quot;.</p>
      <ul className="space-y-3">
        {ranges.map((r, i) => (
          <li key={r.id} className={ui.card}>
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <h2 className={ui.h2}>{r.label}</h2>
              <span className="text-xs text-neutral-600">{r.status === "active" ? "Shown" : "Hidden"}</span>
            </div>
            <ActionForm action={updatePriceRangeAction.bind(null, r.id)} submitLabel="Save" variant="secondary" className="grid gap-3 sm:grid-cols-5 sm:items-end">
              <RangeFields id={String(r.id)} r={r} />
            </ActionForm>
            <div className="mt-3 flex flex-wrap gap-2">
              {i > 0 && <ActionForm action={movePriceRangeAction.bind(null, r.id, "up")} submitLabel="Move up" variant="secondary" />}
              {i < ranges.length - 1 && <ActionForm action={movePriceRangeAction.bind(null, r.id, "down")} submitLabel="Move down" variant="secondary" />}
              <ActionForm
                action={setPriceRangeStatusAction.bind(null, r.id, r.status === "active" ? "inactive" : "active")}
                submitLabel={r.status === "active" ? "Hide" : "Show"}
                variant="secondary"
              />
              <ActionForm action={deletePriceRangeAction.bind(null, r.id)} submitLabel="Delete" variant="danger" confirmText={`Delete the range ${r.label}?`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
