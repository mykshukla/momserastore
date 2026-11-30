import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
// `next build` loads route modules without a database (Docker builds have none); postgres.js only
// connects on the first query, so a placeholder is safe there. Anywhere else a missing URL is an error.
if (!url && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");

export const db = drizzle(postgres(url ?? "postgres://build-without-database", { onnotice: () => {} }), { schema });

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Code that works both on its own and inside a caller's transaction takes this. */
export type DbOrTx = Db | Tx;
