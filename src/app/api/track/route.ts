import { z } from "zod";
import { validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = z.object({ code: z.string().uuid() }).safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Enter your full tracking code." }, { status: 400 });
    const order = await (await getDb()).collection("orders").findOne({ tenantId: tenantId(), requestId: parsed.data.code }, { projection: { status: 1, fulfillment: 1, updatedAt: 1 } });
    if (!order) return Response.json({ error: "Order not found. Check your tracking code." }, { status: 404 });
    return Response.json({ status: order.status, fulfillment: order.fulfillment, updatedAt: order.updatedAt });
  } catch (error) {
    console.error("Could not track order", error);
    return Response.json({ error: "Could not check the order. Please try again." }, { status: 503 });
  }
}
