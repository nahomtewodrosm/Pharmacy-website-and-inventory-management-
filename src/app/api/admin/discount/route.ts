import { z } from "zod";
import { isAdmin, validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";

const schema = z.discriminatedUnion("enabled", [
  z.object({ enabled: z.literal(false) }),
  z.object({ enabled: z.literal(true), percent: z.number().int().min(1).max(100), endsAt: z.iso.datetime() }),
]);

export async function POST(request: Request) {
  try {
    if (!validOrigin(request) || !(await isAdmin())) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const input = schema.safeParse(await request.json());
    if (!input.success || (input.data.enabled && new Date(input.data.endsAt).getTime() <= Date.now())) {
      return Response.json({ error: "Enter a percentage from 1 to 100 and a future end time." }, { status: 400 });
    }
    const settings = (await getDb()).collection("settings");
    await settings.createIndex({ tenantId: 1 }, { unique: true });
    if (input.data.enabled) {
      await settings.updateOne({ tenantId: tenantId() }, { $set: { discount: { percent: input.data.percent, endsAt: new Date(input.data.endsAt) } } }, { upsert: true });
    } else {
      await settings.updateOne({ tenantId: tenantId() }, { $unset: { discount: "" } });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save discount", error);
    return Response.json({ error: "Could not save the discount." }, { status: 503 });
  }
}
