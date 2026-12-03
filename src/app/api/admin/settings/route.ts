import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = z.object({ vatMode: z.enum(["inclusive", "exclusive"]) }).safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Invalid VAT setting." }, { status: 400 });
    const db = await getDb();
    await db.collection("settings").createIndex({ tenantId: 1 }, { unique: true });
    await db.collection("settings").updateOne({ tenantId: tenantId() }, { $set: { vatMode: parsed.data.vatMode } }, { upsert: true });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save settings", error);
    return Response.json({ error: "Could not save settings." }, { status: 503 });
  }
}
