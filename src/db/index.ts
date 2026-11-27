import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");

export const db = drizzle(postgres(url, { onnotice: () => {} }), { schema });

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Code that works both on its own and inside a caller's transaction takes this. */
export type DbOrTx = Db | Tx;
