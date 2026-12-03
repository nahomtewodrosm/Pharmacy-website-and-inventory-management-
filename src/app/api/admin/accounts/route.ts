import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const parsed = z.object({ cbe: z.string().trim().max(200), telebirr: z.string().trim().max(200) }).safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Invalid payment details." }, { status: 400 });
    const settings = (await getDb()).collection("settings");
    await settings.createIndex({ tenantId: 1 }, { unique: true });
    await settings.updateOne({ tenantId: tenantId() }, { $set: parsed.data }, { upsert: true });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save payment accounts", error);
    return Response.json({ error: "Could not save payment accounts." }, { status: 503 });
  }
}
