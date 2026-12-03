import { ObjectId } from "mongodb";
import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getClient, getDb, tenantId } from "@/lib/mongodb";
import { allocateStock } from "@/lib/inventory";
import { discountedPrice } from "@/lib/vat";
import { getDiscount, getVatMode } from "@/lib/settings";

const saleSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i),
  quantity: z.number().int().min(1).max(10000),
  requestId: z.string().uuid(),
  expectedUnitPriceCents: z.number().int().min(0).max(1_000_000_000),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const input = saleSchema.safeParse(await request.json());
    if (!input.success) return Response.json({ error: "Invalid sale details." }, { status: 400 });
    const { productId, quantity, requestId } = input.data;
    const tenant = tenantId();
    const db = await getDb();
    const sales = db.collection("sales");
    await sales.createIndex({ tenantId: 1, requestId: 1 }, { unique: true });
    const client = await getClient();
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await sales.findOne({ tenantId: tenant, requestId }, { session });
        if (existing) {
          if (existing.productId.toString() !== productId || existing.quantity !== quantity) throw new Error("REQUEST_CONFLICT");
          return;
        }
        const product = await db.collection("products").findOneAndUpdate(
          { _id: new ObjectId(productId), tenantId: tenant, active: true, prescriptionRequired: false },
          { $inc: { inventoryVersion: 1 } }, { session, returnDocument: "before" },
        );
        if (!product) throw new Error("STOCK_UNAVAILABLE");
        const allocations = await allocateStock(db, tenant, product._id, quantity, session);
        const vatMode = await getVatMode(session);
        const discount = await getDiscount(session);
        const amounts = discountedPrice(product.priceCents, quantity, false, vatMode, discount?.percent ?? 0);
        if (amounts.discountedUnitCents !== input.data.expectedUnitPriceCents) throw new Error("PRICE_CHANGED");
        await sales.insertOne({
          tenantId: tenant, requestId, productId: product._id, productName: product.name,
          quantity, unitPriceCents: product.priceCents, ...amounts, vatMode, allocations, createdAt: new Date(),
        }, { session });
        await db.collection("inventoryMovements").insertOne({
          tenantId: tenant, productId: product._id, quantity: -quantity, reason: "sale", requestId, createdAt: new Date(),
        }, { session });
      });
    } finally {
      await session.endSession();
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "STOCK_UNAVAILABLE") return Response.json({ error: "Insufficient stock or this item requires a prescription review." }, { status: 409 });
    if (error instanceof Error && error.message === "REQUEST_CONFLICT") return Response.json({ error: "This sale request was already used for different details. Refresh before recording another sale." }, { status: 409 });
    if (error instanceof Error && error.message === "PRICE_CHANGED") return Response.json({ error: "The price changed. Refresh the dashboard and review the current price before recording the sale." }, { status: 409 });
    console.error("Could not record sale", error);
    return Response.json({ error: "Could not record the sale. Please try again." }, { status: 503 });
  }
}
