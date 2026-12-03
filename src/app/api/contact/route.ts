import { z } from "zod";
import { validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";
import { POLICY_VERSION } from "@/lib/policy";

export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) return Response.json({ error: "Unauthorized." }, { status: 401 });
    const input = z.object({
      name: z.string().trim().min(1).max(100),
      contact: z.string().trim().min(3).max(150),
      message: z.string().trim().min(1).max(2000),
      policyAccepted: z.literal(true),
    }).safeParse(await request.json());
    if (!input.success) return Response.json({ error: "Please check your contact details and message." }, { status: 400 });
    await (await getDb()).collection("contactMessages").insertOne({ tenantId: tenantId(), ...input.data, policyVersion: POLICY_VERSION, policyAcceptedAt: new Date(), createdAt: new Date() });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save contact message", error);
    return Response.json({ error: "Could not send your message. Please try again." }, { status: 503 });
  }
}
