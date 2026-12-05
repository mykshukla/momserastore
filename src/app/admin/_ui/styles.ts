// Shared Tailwind class strings for the admin panel. Visible focus on every control (CLAUDE.md).
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple";

export const ui = {
  label: "block text-sm font-medium text-neutral-800",
  hint: "text-xs text-neutral-600",
  input: `mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm ${focus}`,
  primary: `inline-flex items-center justify-center rounded-md bg-brand-deep-purple px-4 py-2 text-sm font-medium text-white hover:bg-brand-purple disabled:opacity-60 ${focus}`,
  secondary: `inline-flex items-center justify-center rounded-md border border-brand-deep-purple px-4 py-2 text-sm font-medium text-brand-deep-purple hover:bg-brand-blush disabled:opacity-60 ${focus}`,
  danger: `inline-flex items-center justify-center rounded-md border border-red-700 px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-60 ${focus}`,
  // compact buttons for table rows
  rowAction: `inline-flex items-center rounded-md border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:border-brand-deep-purple hover:text-brand-deep-purple disabled:opacity-60 ${focus}`,
  rowDanger: `inline-flex items-center rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-60 ${focus}`,
  plain: `text-sm text-white underline disabled:opacity-60 ${focus}`,
  card: "rounded-xl border border-neutral-200 bg-white p-4 sm:p-6",
  h1: "text-xl font-semibold text-brand-deep-purple",
  h2: "text-base font-semibold text-brand-deep-purple",
  table: "w-full text-left text-sm",
  th: "border-b border-neutral-200 px-2 py-2 text-xs font-medium text-neutral-600",
  td: "border-b border-neutral-100 px-2 py-2 align-top",
  link: `text-brand-deep-purple underline-offset-2 hover:underline ${focus}`,
  focus,
};
