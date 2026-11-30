// `pnpm db:deploy`: applies new migrations, then the seed (safe to run again). Runs before every
// deploy (Railway pre-deploy command). Uses drizzle-orm's migrator, so drizzle-kit is not needed.
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "./index";
import { seed } from "./seed";

async function main() {
  await migrate(db, { migrationsFolder: "./src/db/migrations" });
  console.log("Migrations applied.");
  await db.transaction((tx) => seed(tx));
  console.log("Seed done.");
  await db.$client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
