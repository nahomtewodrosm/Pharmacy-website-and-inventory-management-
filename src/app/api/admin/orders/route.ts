import { ObjectId } from "mongodb";
import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { allocateStock } from "@/lib/inventory";
import { getClient, getDb, tenantId } from "@/lib/mongodb";
import { canTransitionOrder } from "@/lib/orders";

const schema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i),
  status: z.enum(["approved", "declined", "ready", "on_the_way"]),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const input = schema.safeParse(await request.json());
    if (!input.success) return Response.json({ error: "Invalid order update." }, { status: 400 });
    const db = await getDb();
    const tenant = tenantId();
    const session = (await getClient()).startSession();
    try {
      await session.withTransaction(async () => {
        const order = await db.collection("orders").findOne({ _id: new ObjectId(input.data.id), tenantId: tenant }, { session });
        if (!order) throw new Error("NOT_FOUND");
        const next = input.data.status;
        if (order.status === next) return;
        const pending = order.status === "pending" || order.status === "reserved";
        if (!canTransitionOrder(order.status, next, order.fulfillment)) throw new Error("INVALID_TRANSITION");
        const now = new Date();
        if (pending && next === "approved") {
          for (const item of order.items) {
            let allocations = item.allocations;
            if (order.status !== "reserved") {
              const product = await db.collection("products").findOneAndUpdate(
                { _id: item.productId, tenantId: tenant, active: true, prescriptionRequired: false },
                { $inc: { inventoryVersion: 1 } }, { session, returnDocument: "before" },
              );
              if (!product) throw new Error("STOCK_UNAVAILABLE");
              allocations = await allocateStock(db, tenant, item.productId, item.quantity, session);
              await db.collection("inventoryMovements").insertOne({ tenantId: tenant, productId: item.productId, quantity: -item.quantity, reason: "order-sale", orderId: order._id, createdAt: now }, { session });
            }
            await db.collection("sales").insertOne({
              tenantId: tenant, requestId: `order:${order._id}:${item.productId}`, orderId: order._id,
              productId: item.productId, productName: item.productName, quantity: item.quantity,
              unitPriceCents: item.unitPriceCents, netCents: item.netCents,
              originalUnitCents: item.originalUnitCents, discountedUnitCents: item.discountedUnitCents,
              discountPercent: item.discountPercent, discountCents: item.discountCents,
              vatCents: item.vatCents, totalCents: item.totalCents, vatMode: order.vatMode, allocations, createdAt: now,
            }, { session });
          }
        }
        if (order.status === "reserved" && next === "declined") {
          for (const item of order.items) {
            for (const allocation of item.allocations) {
              const updated = await db.collection("batches").updateOne({ _id: allocation.batchId, tenantId: tenant, productId: item.productId }, { $inc: { quantity: allocation.quantity } }, { session });
              if (!updated.matchedCount) throw new Error("MISSING_BATCH");
            }
            await db.collection("inventoryMovements").insertOne({ tenantId: tenant, productId: item.productId, quantity: item.quantity, reason: "order-declined", orderId: order._id, createdAt: now }, { session });
          }
        }
        const result = await db.collection("orders").updateOne({ _id: order._id, tenantId: tenant, status: order.status }, { $set: { status: next, updatedAt: now, ...(next === "approved" ? { approvedAt: now } : {}) } }, { session });
        if (!result.modifiedCount) throw new Error("INVALID_TRANSITION");
      });
    } finally { await session.endSession(); }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return Response.json({ error: "Order not found." }, { status: 404 });
    if (error instanceof Error && error.message === "STOCK_UNAVAILABLE") return Response.json({ error: "Insufficient available stock to approve this order." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_TRANSITION") return Response.json({ error: "This order cannot be moved to that status." }, { status: 409 });
    console.error("Could not update order", error);
    return Response.json({ error: "Could not update the order." }, { status: 503 });
  }
}
