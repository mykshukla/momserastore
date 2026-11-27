import { ui } from "../../../_ui/styles";

type Values = { name: string; slug: string; parentId: number | null; description: string | null };
type Parent = { id: number; name: string };

/** Category form fields, shared by New and Edit. Only top categories can be parents (D-007). */
export function CategoryFields({ parents, c }: { parents: Parent[]; c?: Values }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="name" className={ui.label}>
          Name
        </label>
        <input id="name" name="name" required maxLength={100} defaultValue={c?.name} className={ui.input} />
      </div>
      <div>
        <label htmlFor="parentId" className={ui.label}>
          Inside
        </label>
        <select id="parentId" name="parentId" defaultValue={c?.parentId ?? ""} className={ui.input}>
          <option value="">Nothing: a top category</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} (as a subcategory)
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="description" className={ui.label}>
          Description (optional)
        </label>
        <textarea id="description" name="description" rows={3} maxLength={1000} defaultValue={c?.description ?? ""} className={ui.input} />
      </div>
      {c && (
        <div className="sm:col-span-2">
          <label htmlFor="slug" className={ui.label}>
            Web address
          </label>
          <input id="slug" name="slug" maxLength={80} defaultValue={c.slug} aria-describedby="slug-hint" className={ui.input} />
          <p id="slug-hint" className={ui.hint}>
            Lower-case letters, numbers and dashes. Changing it changes the category&apos;s link.
          </p>
        </div>
      )}
    </div>
  );
}
