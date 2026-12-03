import { createSession, passwordMatches, validOrigin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";
import { z } from "zod";

export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
    const input = z.object({ password: z.string().min(1).max(256) }).safeParse(await request.json());
    if (!input.success) return Response.json({ error: "Enter your password." }, { status: 400 });
    const db = await getDb();
    await db.collection("loginAttempts").createIndex({ tenantId: 1, bucket: 1 }, { unique: true });
    await db.collection("loginAttempts").createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 });
    const bucket = Math.floor(Date.now() / 600000);
    const attempts = await db.collection("loginAttempts").findOneAndUpdate(
      { tenantId: tenantId(), bucket },
      { $inc: { count: 1 }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, returnDocument: "after" },
    );
    if (!attempts || attempts.count > 10) return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
    if (!(await passwordMatches(input.data.password))) return Response.json({ error: "Invalid password." }, { status: 401 });
    await createSession();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Admin login failed", error);
    return Response.json({ error: "Admin login is unavailable. Check server configuration." }, { status: 503 });
  }
}
