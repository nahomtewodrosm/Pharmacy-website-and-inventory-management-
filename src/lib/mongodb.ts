import { MongoClient } from "mongodb";

let connection: Promise<MongoClient> | undefined;

export function tenantId() {
  const id = process.env.TENANT_ID;
  if (!id) throw new Error("TENANT_ID must be configured.");
  return id;
}

export async function getClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI must be configured.");
  if (!process.env.MONGODB_DB) throw new Error("MONGODB_DB must be configured.");
  if (!connection) {
    connection = new MongoClient(uri).connect().catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

export async function getDb() {
  const client = await getClient();
  return client.db(process.env.MONGODB_DB);
}
