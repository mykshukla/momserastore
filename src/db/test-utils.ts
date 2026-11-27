import { db, type Tx } from "./index";

class Rollback extends Error {}

/** Runs a test body inside a transaction that is always rolled back, so tests leave no data behind. */
export async function inRollback(fn: (tx: Tx) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await fn(tx);
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}
