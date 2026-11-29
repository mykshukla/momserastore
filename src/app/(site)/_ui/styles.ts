// Shared classes for the public site. Visible focus on every control (CLAUDE.md).
const focus = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple";

export const site = {
  focus,
  h1: "text-2xl font-semibold text-brand-deep-purple",
  h2: "text-lg font-semibold text-brand-deep-purple",
  link: `text-brand-deep-purple underline underline-offset-2 hover:text-brand-purple ${focus}`, // underlined: links in text must not rely on colour alone
  navLink: `text-neutral-800 hover:text-brand-purple ${focus}`,
  label: "block text-sm font-medium text-neutral-800",
  input: `mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm ${focus}`,
  button: `inline-flex items-center justify-center rounded-md bg-brand-deep-purple px-4 py-2 text-sm font-medium text-white hover:bg-brand-purple ${focus}`,
  card: "rounded-xl border border-neutral-200 bg-white",
};
