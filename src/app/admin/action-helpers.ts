import { refresh } from "next/cache";
import { publicDataChanged } from "@/modules/api/public-cache";
import { AppError } from "@/modules/auth/errors";

/**
 * `redirectTo` makes the form do a full page load. Used whenever who is logged in changes (login,
 * logout, password change): a soft navigation could replay the browser's cached admin pages from
 * before the change (seen in e2e: /admin served the old redirect to /admin/change-password).
 */
export type ActionState = { error?: string; notice?: string; temporaryPassword?: string; forUser?: string; redirectTo?: string };

/** Runs a change, turns rule errors into a message, and refreshes the page. */
export async function run(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    const result = await fn();
    publicDataChanged();
    refresh();
    return result ?? { notice: "Saved." };
  } catch (e) {
    if (e instanceof AppError) return { error: e.message };
    throw e; // includes Next's redirect signal
  }
}

export const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");
