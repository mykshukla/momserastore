// `pnpm admin:create-owner`: asks for the first Owner's details in the terminal. The password is
// typed by the owner, never shown, never stored in plain text, and never has a default.
import { db } from "@/db";
import { ask, closePrompt } from "./cli-prompt";
import { AppError } from "./errors";
import { createFirstOwner } from "./first-owner";

async function main() {
  console.log("Create the first Owner for the Mom's Era admin panel.\n");
  const username = await ask("Username: ");
  const displayName = await ask("Your name: ");
  const password = await ask("Password (at least 10 characters): ", true);
  if ((await ask("Type the password again: ", true)) !== password) throw new AppError("invalid", "The two passwords don't match.");
  const user = await db.transaction((tx) => createFirstOwner(tx, { username, displayName, password }));
  console.log(`\nOwner "${user.username}" created. Log in at /admin/login.`);
}

main()
  .catch((e: unknown) => {
    console.error(`\n${e instanceof AppError ? e.message : String(e)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    closePrompt();
    await db.$client.end();
  });
