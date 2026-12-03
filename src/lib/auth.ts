import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb, tenantId } from "@/lib/mongodb";

const cookieName = "pharmacy_admin";

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error("SESSION_SECRET must contain at least 32 bytes.");
  return new TextEncoder().encode(value);
}

export function validOrigin(request: Request) {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL must be configured.");
  return request.headers.get("origin") === new URL(appUrl).origin;
}

export async function passwordMatches(password: string) {
  const credential = await (await getDb()).collection("adminCredentials").findOne(
    { tenantId: tenantId() },
    { projection: { passwordHash: 1 } },
  );
  if (!credential?.passwordHash || typeof credential.passwordHash !== "string") {
    throw new Error("ADMIN_PASSWORD_NOT_CONFIGURED");
  }
  return bcrypt.compare(password, credential.passwordHash);
}

export async function createSession() {
  const token = await new SignJWT({ tenant: tenantId(), role: "admin" })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(secret());
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 8 * 60 * 60 });
}

export async function isAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return payload.role === "admin" && payload.tenant === tenantId();
  } catch {
    return false;
  }
}

export async function clearSession() {
  (await cookies()).delete(cookieName);
}
