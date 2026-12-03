import { ObjectId } from "mongodb";
import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getClient, getDb, tenantId } from "@/lib/mongodb";

const schema = z.object({
  saleId: z.string().regex(/^[a-f0-9]{24}$/i),
  quantity: z.number().int().min(1).max(10000),
  reason: z.string().trim().min(3).max(250),
  restock: z.boolean(),
  eligibleConfirmed: z.boolean(),
  requestId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success || (parsed.data.restock && !parsed.data.eligibleConfirmed)) {
      return Response.json({ error: "Check the return details and confirm eligibility before restocking." }, { status: 400 });
    }
    const input = parsed.data;
    const db = await getDb();
    const tenant = tenantId();
    const returns = db.collection("returns");
    await returns.createIndex({ tenantId: 1, requestId: 1 }, { unique: true });
    const session = (await getClient()).startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await returns.findOne({ tenantId: tenant, requestId: input.requestId }, { session });
        if (existing) {
          if (existing.saleId.toString() !== input.saleId || existing.quantity !== input.quantity || existing.restock !== input.restock || existing.reason !== input.reason) throw new Error("REQUEST_CONFLICT");
          return;
        }
        const sale = await db.collection("sales").findOne({ _id: new ObjectId(input.saleId), tenantId: tenant }, { session });
        if (!sale || !Array.isArray(sale.allocations) || !sale.quantity || !Number.isSafeInteger(sale.totalCents) || sale.totalCents % sale.quantity !== 0) throw new Error("UNSUPPORTED_SALE");
        const returned = sale.returnedQuantity || 0;
        if (returned + input.quantity > sale.quantity) throw new Error("QUANTITY_EXCEEDED");
        let skip = returned;
        let remaining = input.quantity;
        const allocations: { batchId: ObjectId; quantity: number }[] = [];
        for (const allocation of sale.allocations) {
          const skipped = Math.min(skip, allocation.quantity);
          skip -= skipped;
          const amount = Math.min(remaining, allocation.quantity - skipped);
          if (amount > 0) { allocations.push({ batchId: allocation.batchId, quantity: amount }); remaining -= amount; }
        }
        if (remaining !== 0) throw new Error("UNSUPPORTED_SALE");
        if (input.restock) {
          for (const allocation of allocations) {
            const result = await db.collection("batches").updateOne(
              { _id: allocation.batchId, tenantId: tenant, productId: sale.productId, expiresAt: { $gt: new Date() } },
              { $inc: { quantity: allocation.quantity } }, { session },
            );
            if (result.modifiedCount !== 1) throw new Error("BATCH_EXPIRED");
            await db.collection("inventoryMovements").insertOne({ tenantId: tenant, productId: sale.productId, batchId: allocation.batchId, quantity: allocation.quantity, reason: "return", requestId: input.requestId, createdAt: new Date() }, { session });
          }
        }
        const updated = await db.collection("sales").updateOne({ _id: sale._id, tenantId: tenant }, { $inc: { returnedQuantity: input.quantity } }, { session });
        if (updated.modifiedCount !== 1) throw new Error("UNSUPPORTED_SALE");
        await returns.insertOne({
          tenantId: tenant, saleId: sale._id, productId: sale.productId, productName: sale.productName,
          quantity: input.quantity, totalCents: sale.totalCents / sale.quantity * input.quantity,
          reason: input.reason, restock: input.restock, allocations, requestId: input.requestId, createdAt: new Date(),
        }, { session });
      });
    } finally { await session.endSession(); }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        UNSUPPORTED_SALE: "This sale cannot be returned automatically; it may predate batch tracking.",
        QUANTITY_EXCEEDED: "The return quantity exceeds the remaining sold quantity.",
        BATCH_EXPIRED: "A source batch is expired or unavailable. Record the return without restocking.",
        REQUEST_CONFLICT: "This request was already used for different return details.",
      };
      if (messages[error.message]) return Response.json({ error: messages[error.message] }, { status: 409 });
    }
    console.error("Could not record return", error);
    return Response.json({ error: "Could not record the return." }, { status: 503 });
  }
}
