import { ObjectId } from "mongodb";
import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getClient, getDb, tenantId } from "@/lib/mongodb";
import { expiryEnd } from "@/lib/inventory";

const batchSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i),
  batchNumber: z.string().trim().min(1).max(100),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.number().int().min(1).max(100000),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = batchSchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Check the batch details." }, { status: 400 });
    let expiresAt: Date;
    try { expiresAt = expiryEnd(parsed.data.expiryDate); } catch { return Response.json({ error: "Invalid expiry date." }, { status: 400 }); }
    if (expiresAt <= new Date()) return Response.json({ error: "Cannot add an expired batch." }, { status: 400 });
    const db = await getDb();
    const client = await getClient();
    const session = client.startSession();
    const productId = new ObjectId(parsed.data.productId);
    const tenant = tenantId();
    try {
      await session.withTransaction(async () => {
        const product = await db.collection("products").findOne({ _id: productId, tenantId: tenant }, { session });
        if (!product) throw new Error("PRODUCT_NOT_FOUND");
        const result = await db.collection("batches").insertOne({
          tenantId: tenant, productId, batchNumber: parsed.data.batchNumber, expiresAt,
          quantity: parsed.data.quantity, receivedQuantity: parsed.data.quantity, createdAt: new Date(),
        }, { session });
        await db.collection("inventoryMovements").insertOne({
          tenantId: tenant, productId, batchId: result.insertedId, quantity: parsed.data.quantity, reason: "restock", createdAt: new Date(),
        }, { session });
      });
    } finally { await session.endSession(); }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") return Response.json({ error: "Product not found." }, { status: 404 });
    console.error("Could not add batch", error);
    return Response.json({ error: "Could not add the batch." }, { status: 503 });
  }
}
