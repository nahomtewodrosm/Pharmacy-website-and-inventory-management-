import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";

const prompt = createInterface({ input: process.stdin, output: process.stdout });
console.log("Password entry is visible in this terminal. Do not use a shared screen.");
const password = await prompt.question("Admin password (at least 12 characters): ");
prompt.close();
if (password.length < 12 || password.length > 256) {
  console.error("Password must be between 12 and 256 characters.");
  process.exitCode = 1;
} else {
  const salt = randomBytes(16).toString("hex");
  console.log(`ADMIN_PASSWORD_HASH=${salt}:${scryptSync(password, salt, 64).toString("hex")}`);
}
