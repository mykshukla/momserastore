import { revalidateTag } from "next/cache";

/** Tag on every cached read the public site makes (src/app/(site)/_data.ts). */
export const PUBLIC_CACHE_TAG = "public-site";

/**
 * Called after every successful admin change (server actions and admin API writes), so the public
 * site never shows stale prices, statuses or settings: the next visit reads fresh data.
 */
export function publicDataChanged() {
  revalidateTag(PUBLIC_CACHE_TAG, { expire: 0 });
}
