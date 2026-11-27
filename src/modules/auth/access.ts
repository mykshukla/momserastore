import { AppError } from "./errors";
import type { Permission } from "./permissions";
import type { AdminActor } from "./session";

export const can = (actor: AdminActor, permission: Permission) => actor.permissions.has(permission);

/** Every module function that changes or reads admin data calls this first (CLAUDE.md rule 9). */
export function assertCan(actor: AdminActor, permission: Permission) {
  if (actor.mustChangePassword) throw new AppError("forbidden", "Change your temporary password first.");
  if (!can(actor, permission)) throw new AppError("forbidden", "You don't have permission to do this.");
}
