// Shared classes for the public site, following the owner's design reference (D-020).
// Visible focus on every control (CLAUDE.md).
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grape";
const pill = `inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const site = {
  focus,
  container: "mx-auto w-full max-w-[1240px] px-5",
  serif: "font-serif font-normal text-plum",
  h1: "font-serif text-[40px] font-normal leading-[1.08] text-plum",
  h2: "font-serif text-[32px] font-normal leading-tight text-plum",
  h3: "font-serif text-2xl font-normal text-plum",
  kicker: "self-start rounded-xl bg-peach-soft px-2.5 py-1 text-xs font-bold uppercase tracking-[.1em] text-peach-ink",
  overline: "text-xs font-bold uppercase tracking-[.08em] text-muted",
  // Links inside text are underlined: they must not rely on colour alone.
  link: `text-grape underline underline-offset-2 hover:text-grape-dark ${focus}`,
  more: `font-semibold text-grape hover:text-grape-dark ${focus}`,
  navLink: `text-ink hover:text-grape ${focus}`,
  label: "flex flex-col gap-1 text-[13px] font-semibold text-ink",
  hint: "font-normal text-faint",
  input: `h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] font-normal ${focus}`,
  textarea: `w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] font-normal ${focus}`,
  error: "text-[13px] font-medium text-error",
  button: `${pill} h-12 bg-grape px-6 text-white hover:bg-grape-dark`,
  buttonSm: `${pill} h-[38px] border-[1.5px] px-4 text-[13.5px] font-semibold`,
  buttonOutline: `${pill} h-12 border-[1.5px] border-grape bg-white px-6 text-grape hover:bg-lilac`,
  buttonWhatsApp: `${pill} h-12 border-[1.5px] border-whatsapp bg-white px-5 text-whatsapp hover:bg-[#eef8f2]`,
  card: "rounded-[20px] border border-line bg-white",
  note: "rounded-[14px] bg-soft px-3.5 py-3 text-[13px] text-muted",
};
