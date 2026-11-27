// `pnpm db:seed`: loads starting data into the database named by DATABASE_URL.
import { db } from "./index";
import { seed } from "./seed";

async function main() {
  await db.transaction((tx) => seed(tx));
  console.log("Seed done.");
  await db.$client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
