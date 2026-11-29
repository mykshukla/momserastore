import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { createFirstOwner } from "@/modules/auth/first-owner";
import * as schema from "@/db/schema";
import { seed } from "@/db/seed";
import { E2E_DATABASE_URL } from "../playwright.config";
import { OWNER } from "./fixtures";

// A brand-new e2e database every run: drop, create, migrate, seed, first Owner.
export default async function globalSetup() {
  const name = new URL(E2E_DATABASE_URL).pathname.slice(1);
  if (!name.endsWith("_e2e")) throw new Error(`Refusing to reset "${name}": name must end in _e2e.`);
  const adminUrl = new URL(E2E_DATABASE_URL);
  adminUrl.pathname = "/postgres";

  const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists "${name}" with (force)`);
  await admin.unsafe(`create database "${name}"`);
  await admin.end();

  const client = postgres(E2E_DATABASE_URL, { max: 1, onnotice: () => {} });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./src/db/migrations" });
  await createFirstOwner(db, { username: OWNER.username, displayName: "E2E Owner", password: OWNER.password });
  // Every e2e request comes from one address: raise the per-address limits so the specs don't trip them.
  await seed(db);
  await db
    .update(schema.businessSetting)
    .set({ value: 1000 })
    .where(inArray(schema.businessSetting.key, ["security.enquiry_limit"]));
  await db.update(schema.businessSetting).set({ value: 20 }).where(inArray(schema.businessSetting.key, ["security.max_failed_attempts"]));
  await client.end();
}
