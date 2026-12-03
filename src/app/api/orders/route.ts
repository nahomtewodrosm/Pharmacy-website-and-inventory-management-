import { ObjectId, Binary } from "mongodb";
import { z } from "zod";
import { validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";
import { getDiscount, getVatMode } from "@/lib/settings";
import { discountedPrice } from "@/lib/vat";
import { deliveryFeeForItem } from "@/lib/orders";
import { POLICY_VERSION } from "@/lib/policy";

const orderSchema = z.object({
  requestId: z.string().uuid(),
  customerName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(3).max(40),
  fulfillment: z.enum(["pickup", "delivery"]),
  address: z.string().trim().max(300),
  notes: z.string().trim().max(500),
  expectedTotalCents: z.number().int().min(0).max(1_000_000_000),
  policyAccepted: z.literal(true),
  items: z.array(z.object({
    productId: z.string().regex(/^[a-f0-9]{24}$/),
    quantity: z.number().int().min(1).max(100),
  })).min(1).max(50).refine((items) => new Set(items.map((item) => item.productId)).size === items.length),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const length = Number(request.headers.get("content-length"));
    if (!length || length > 2_500_000) return Response.json({ error: "Order or image is too large." }, { status: 413 });
    const form = await request.formData();
    const raw = form.get("order");
    const file = form.get("proof");
    if (typeof raw !== "string") return Response.json({ error: "Invalid order." }, { status: 400 });
    let data: unknown;
    try { data = JSON.parse(raw); } catch { return Response.json({ error: "Invalid order." }, { status: 400 }); }
    const parsed = orderSchema.safeParse(data);
    if (!parsed.success || (parsed.data.fulfillment === "delivery" && !parsed.data.address)) {
      return Response.json({ error: "Check your order and contact details." }, { status: 400 });
    }
    if ((parsed.data.expectedTotalCents > 0 && !(file instanceof File)) ||
        (file !== null && (!(file instanceof File) || file.size < 1 || file.size > 2_000_000))) {
      return Response.json({ error: "A payment screenshot of at most 2 MB is required for paid orders." }, { status: 400 });
    }
    const bytes = file instanceof File ? Buffer.from(await file.arrayBuffer()) : null;
    const png = bytes?.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ?? false;
    const jpeg = bytes !== null && bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (bytes && !png && !jpeg) return Response.json({ error: "Upload a PNG or JPEG screenshot." }, { status: 400 });
    const input = parsed.data;
    const db = await getDb();
    const tenant = tenantId();
    const orders = db.collection("orders");
    await orders.createIndex({ tenantId: 1, requestId: 1 }, { unique: true });
    const existing = await orders.findOne({ tenantId: tenant, requestId: input.requestId });
    if (existing) {
      const sameItems = Array.isArray(existing.items) && existing.items.length === input.items.length &&
        input.items.every((item) => existing.items.some((saved: { productId: ObjectId; quantity: number }) => saved.productId.toString() === item.productId && saved.quantity === item.quantity));
      const sameProof = bytes ? existing.proof instanceof Binary && Buffer.from(existing.proof.value()).equals(bytes) : !existing.proof;
      if (!sameItems || !sameProof || existing.customerName !== input.customerName || existing.phone !== input.phone ||
          existing.fulfillment !== input.fulfillment || existing.address !== input.address || existing.notes !== input.notes ||
          existing.totalCents !== input.expectedTotalCents) {
        return Response.json({ error: "This checkout request was already submitted with different details. Check your previous order before placing another." }, { status: 409 });
      }
      return Response.json({ ok: true, orderId: existing._id.toString(), trackingCode: input.requestId });
    }

    const products = await db.collection("products").find({
      _id: { $in: input.items.map((item) => new ObjectId(item.productId)) }, tenantId: tenant, active: true,
    }).toArray();
    const byId = new Map(products.map((product) => [product._id.toString(), product]));
    const [vatMode, discount] = await Promise.all([getVatMode(), getDiscount()]);
    let totalCents = 0;
    let deliveryFeeCents = 0;
    const items = [];
    for (const item of input.items) {
      const product = byId.get(item.productId);
      if (!product || product.prescriptionRequired) return Response.json({ error: "An item is unavailable or requires a prescription review." }, { status: 409 });
      const amounts = discountedPrice(product.priceCents, item.quantity, false, vatMode, discount?.percent ?? 0);
      const fee = deliveryFeeForItem(input.fulfillment, product.deliveryFeeCents ?? 0, item.quantity);
      totalCents += amounts.totalCents;
      deliveryFeeCents += fee;
      items.push({ productId: product._id, productName: product.name, quantity: item.quantity, unitPriceCents: product.priceCents, ...amounts, deliveryFeeCents: fee });
    }
    if (totalCents + deliveryFeeCents !== input.expectedTotalCents) return Response.json({ error: "Prices or delivery fees changed. Refresh your bag and check the new total before paying." }, { status: 409 });
    const result = await orders.insertOne({
      tenantId: tenant, requestId: input.requestId, customerName: input.customerName, phone: input.phone,
      fulfillment: input.fulfillment, address: input.address, notes: input.notes, items,
      totalCents: totalCents + deliveryFeeCents, deliveryFeeCents, vatMode,
      policyVersion: POLICY_VERSION, policyAcceptedAt: new Date(),
      ...(bytes ? { proof: new Binary(bytes), proofType: png ? "image/png" : "image/jpeg" } : {}),
      status: "pending", createdAt: new Date(), updatedAt: new Date(),
    });
    return Response.json({ ok: true, orderId: result.insertedId.toString(), trackingCode: input.requestId });
  } catch (error) {
    console.error("Could not submit order", error);
    return Response.json({ error: "Could not submit the order. Please try again." }, { status: 503 });
  }
}
