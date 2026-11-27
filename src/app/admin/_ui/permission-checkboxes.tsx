import { PERMISSION_GROUPS } from "@/modules/auth/permissions";
import { ui } from "./styles";

/** Permission ticks for one role, grouped like the Rights screen. */
export function PermissionCheckboxes({ name, checked }: { name: string; checked: readonly string[] }) {
  return (
    <fieldset className="mt-4 space-y-4">
      <legend className={ui.label}>Permissions</legend>
      {PERMISSION_GROUPS.map((g) => (
        <div key={g.title}>
          <p className="text-sm font-medium text-brand-deep-purple">{g.title}</p>
          <ul className="mt-1 grid gap-1 sm:grid-cols-2">
            {g.items.map(([p, label]) => (
              <li key={p}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name={name} value={p} defaultChecked={checked.includes(p)} className="h-4 w-4 accent-brand-deep-purple" />
                  {label}
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </fieldset>
  );
}
