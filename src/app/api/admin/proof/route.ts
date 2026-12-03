import { ObjectId, Binary } from "mongodb";
import { isAdmin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

export async function GET(request: Request) {
  try {
    if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!/^[a-f0-9]{24}$/i.test(id)) return new Response("Not found", { status: 404 });
    const order = await (await getDb()).collection("orders").findOne({ _id: new ObjectId(id), tenantId: tenantId() }, { projection: { proof: 1, proofType: 1 } });
    if (!order || !(order.proof instanceof Binary) || !["image/png", "image/jpeg"].includes(order.proofType)) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(order.proof.value()), { headers: { "Content-Type": order.proofType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" } });
  } catch (error) {
    console.error("Could not load payment proof", error);
    return new Response("Could not load payment proof", { status: 503 });
  }
}
