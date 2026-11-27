import { z } from "zod";
import { AppError } from "@/modules/auth/errors";

export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AppError("invalid", r.error.issues[0]?.message ?? "Check the form.");
  return r.data;
}

export function slugify(text: string, fallback: string) {
  const s = text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  return s || fallback;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Blank means "make one from the name". */
export const optionalSlug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .refine((s) => s === "" || SLUG.test(s), "Web address: lower-case letters, numbers and dashes only.")
  .nullish()
  .transform((s) => s || null)
  .default(null);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .nullish()
    .transform((s) => s || null)
    .default(null);

// ---------- Money: exact, in integer paise; numeric(12,2) holds up to 10 rupee digits ----------

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;

/** "1,499.5" -> 149950. Integer arithmetic only (CLAUDE.md rule 4). */
export function toPaise(amount: string) {
  const [rupees, paise = ""] = amount.split(".");
  return Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
}
export const fromPaise = (p: number) => `${Math.floor(p / 100)}.${String(p % 100).padStart(2, "0")}`;

const moneyInput = z.union([z.string(), z.number()]).transform((v) => String(v).trim().replace(/,/g, ""));

/** A required amount, returned as a normalised string like "499.50". No upper business limit. */
export const money = (label: string) =>
  moneyInput
    .refine((s) => MONEY.test(s), `${label}: enter an amount like 499 or 499.50.`)
    .transform((s) => fromPaise(toPaise(s)));

export const optionalMoney = (label: string) =>
  z
    .union([moneyInput, z.null(), z.undefined()])
    .refine((s) => !s || MONEY.test(s), `${label}: enter an amount like 499 or 499.50, or leave it blank.`)
    .transform((s) => (s ? fromPaise(toPaise(s)) : null))
    .default(null);

/** Checkbox ("on") or JSON boolean. */
export const flag = z
  .union([z.boolean(), z.literal("on"), z.literal("true"), z.literal("false"), z.null(), z.undefined()])
  .transform((v) => v === true || v === "on" || v === "true")
  .default(false);

/** New order of `ids` after moving `id` one place up or down, or null if it can't move. */
export function moved(ids: number[], id: number, direction: "up" | "down") {
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
