// `pnpm admin:reset-password`: last-resort reset when an Owner is locked out (run on the server,
// e.g. `railway ssh`). Everyone else's password is reset in the admin panel under Users.
import { db } from "@/db";
import { ask, closePrompt } from "./cli-prompt";
import { AppError } from "./errors";
import { resetPasswordFromTerminal } from "./first-owner";

async function main() {
  console.log("Set a new password for an admin user.\n");
  const username = await ask("Username: ");
  const password = await ask("New password (at least 10 characters): ", true);
  if ((await ask("Type the password again: ", true)) !== password) throw new AppError("invalid", "The two passwords don't match.");
  const user = await db.transaction((tx) => resetPasswordFromTerminal(tx, { username, password }));
  console.log(`\nPassword changed for "${user.username}". They are signed out everywhere and can log in with the new password.`);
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
