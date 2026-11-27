import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Runs once before all tests: creates the test database if needed and applies every migration.
export default async function setup() {
  try {
    process.loadEnvFile();
  } catch {}
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and run `pnpm db:up`.");
  const testUrl = process.env.TEST_DATABASE_URL ?? devUrl.replace(/\/([^/?]+)(\?|$)/, "/$1_test$2");
  const testDb = new URL(testUrl).pathname.slice(1);
  if (!testDb.endsWith("_test")) throw new Error(`Refusing to run tests on "${testDb}": name must end in _test.`);

  const admin = postgres(devUrl, { max: 1, onnotice: () => {} });
  const [exists] = await admin`select 1 from pg_database where datname = ${testDb}`;
  if (!exists) await admin.unsafe(`create database "${testDb}"`);
  await admin.end();

  const client = postgres(testUrl, { max: 1, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "./src/db/migrations" });
  await client.end();
}
