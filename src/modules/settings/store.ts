import { inArray, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { businessSetting } from "@/db/schema";
import { SETTINGS } from "@/db/seed";
import type { AdminActor } from "@/modules/auth/session";

/** Reads setting rows; a missing row falls back to the seed value (the one place defaults live). */
export async function readKeys(db: DbOrTx, keys: string[]) {
  const rows = await db.select().from(businessSetting).where(inArray(businessSetting.key, keys));
  return (key: string): unknown => {
    const row = rows.find((r) => r.key === key);
    return row ? row.value : (SETTINGS[key] ?? null);
  };
}

export async function writeKeys(db: DbOrTx, actor: AdminActor, values: Record<string, unknown>) {
  for (const [key, raw] of Object.entries(values)) {
    const value = raw === null ? sql`'null'::jsonb` : raw; // a JSON null, not SQL NULL (the column is NOT NULL)
    await db
      .insert(businessSetting)
      .values({ key, value, updatedBy: actor.id })
      .onConflictDoUpdate({ target: businessSetting.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
  }
}
