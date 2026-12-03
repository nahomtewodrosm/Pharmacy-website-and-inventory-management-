import { ObjectId, type ClientSession, type Db } from "mongodb";

export function expiryEnd(date: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid expiry date.");
  const start = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== date) throw new Error("Invalid expiry date.");
  return new Date(start.getTime() + 21 * 60 * 60 * 1000);
}

export async function allocateStock(db: Db, tenant: string, productId: ObjectId, quantity: number, session: ClientSession) {
  const batches = await db.collection("batches").find({
    tenantId: tenant, productId, expiresAt: { $gt: new Date() }, quantity: { $gt: 0 },
  }, { session }).sort({ expiresAt: 1, _id: 1 }).toArray();
  let remaining = quantity;
  const allocations: { batchId: ObjectId; quantity: number }[] = [];
  for (const batch of batches) {
    if (!remaining) break;
    const taken = Math.min(remaining, batch.quantity);
    const updated = await db.collection("batches").updateOne(
      { _id: batch._id, tenantId: tenant, productId, quantity: { $gte: taken }, expiresAt: { $gt: new Date() } },
      { $inc: { quantity: -taken } }, { session },
    );
    if (updated.modifiedCount !== 1) throw new Error("STOCK_UNAVAILABLE");
    allocations.push({ batchId: batch._id, quantity: taken });
    remaining -= taken;
  }
  if (remaining) throw new Error("STOCK_UNAVAILABLE");
  return allocations;
}
