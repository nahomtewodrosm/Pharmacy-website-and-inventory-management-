import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";
import { createInterface } from "node:readline/promises";

const { MONGODB_URI, MONGODB_DB, TENANT_ID } = process.env;
if (!MONGODB_URI || !MONGODB_DB || !TENANT_ID) {
  throw new Error("MONGODB_URI, MONGODB_DB and TENANT_ID must be configured.");
}

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const password = await prompt.question("New admin password (at least 12 characters): ");
prompt.close();
if (password.length < 12 || password.length > 256) {
  throw new Error("Password must be between 12 and 256 characters.");
}

const passwordHash = await bcrypt.hash(password, 12);
const client = new MongoClient(MONGODB_URI);
try {
  await client.connect();
  const credentials = client.db(MONGODB_DB).collection("adminCredentials");
  await credentials.createIndex({ tenantId: 1 }, { unique: true });
  await credentials.updateOne(
    { tenantId: TENANT_ID },
    { $set: { passwordHash, updatedAt: new Date() }, $setOnInsert: { tenantId: TENANT_ID, createdAt: new Date() } },
    { upsert: true },
  );
  console.log("Admin password hash stored.");
} finally {
  await client.close();
}
