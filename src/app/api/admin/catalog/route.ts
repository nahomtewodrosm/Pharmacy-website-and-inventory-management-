import { ObjectId } from "mongodb";
import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

const productSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  name: z.string().trim().min(1).max(100),
  category: z.enum(["Vitamins & supplements", "Pain relief", "Skin & personal care", "First aid", "Prescription medicines", "Other"]),
  description: z.string().trim().max(250),
  priceCents: z.number().int().min(0).max(10000000),
  deliveryFeeCents: z.number().int().min(0).max(10000000).default(0),
  lowStockThreshold: z.number().int().min(0).max(100000),
  prescriptionRequired: z.boolean(),
  active: z.boolean(),
  image: z.string().trim().min(1).max(2500000).refine(
    (value) => ["vitamin", "pain", "skin", "oral", "zinc", "firstaid"].includes(value) || /^(https?:\/\/|data:image\/)/i.test(value),
    "Use a built-in illustration, an http(s) URL, or an image file.",
  ),
});

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = productSchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Check the product details and try again." }, { status: 400 });
    const { id, ...fields } = parsed.data;
    const db = await getDb();
    const products = db.collection("products");
    if (id) {
      const result = await products.updateOne({ _id: new ObjectId(id), tenantId: tenantId() }, { $set: { ...fields, updatedAt: new Date() } });
      if (!result.matchedCount) return Response.json({ error: "Product not found." }, { status: 404 });
    } else {
      await products.insertOne({ ...fields, tenantId: tenantId(), createdAt: new Date(), updatedAt: new Date() });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save product", error);
    return Response.json({ error: "Could not save the product." }, { status: 503 });
  }
}
