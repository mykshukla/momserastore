import { createHash } from "node:crypto";
import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { rateLimitEvent } from "@/db/schema";

import { getSecuritySettings } from "@/modules/settings/security";

const WINDOW_MINUTES = 10; // the limit itself is Settings › Security "enquiries per 10 minutes"

/** Records one attempt and says whether it is within the limit. Only a hash of the IP is stored. */
export async function allowAttempt(db: DbOrTx, bucket: string, ip: string | null) {
  const keyHash = createHash("sha256").update(ip ?? "unknown").digest("hex");
  const since = sql`now() - make_interval(mins => ${WINDOW_MINUTES})`;
  const [{ n }] = await db
    .select({ n: count() })
    .from(rateLimitEvent)
    .where(and(eq(rateLimitEvent.bucket, bucket), eq(rateLimitEvent.keyHash, keyHash), gt(rateLimitEvent.createdAt, since)));
  if (n >= (await getSecuritySettings(db)).enquiryLimit) return false;
  await db.insert(rateLimitEvent).values({ bucket, keyHash });
  await db.delete(rateLimitEvent).where(lt(rateLimitEvent.createdAt, sql`now() - interval '1 day'`)); // keep the table small
  return true;
}
