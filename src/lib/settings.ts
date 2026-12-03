import { getDb, tenantId } from "@/lib/mongodb";
import type { VatMode } from "@/lib/vat";
import type { ClientSession } from "mongodb";
import { activeDiscount, type Discount } from "@/lib/discount";

export async function getVatMode(session?: ClientSession): Promise<VatMode> {
  const db = await getDb();
  const settings = await db.collection("settings").findOne({ tenantId: tenantId() }, { session });
  if (!settings || settings.vatMode === undefined) return "inclusive";
  if (settings.vatMode !== "inclusive" && settings.vatMode !== "exclusive") throw new Error("Invalid VAT configuration.");
  return settings.vatMode;
}

export async function getPaymentAccounts() {
  const settings = await (await getDb()).collection("settings").findOne({ tenantId: tenantId() });
  return {
    cbe: typeof settings?.cbe === "string" ? settings.cbe : "",
    telebirr: typeof settings?.telebirr === "string" ? settings.telebirr : "",
  };
}

export async function getDiscount(session?: ClientSession, now = Date.now()): Promise<Discount | null> {
  const settings = await (await getDb()).collection("settings").findOne({ tenantId: tenantId() }, { session });
  if (!settings?.discount) return null;
  const { percent, endsAt } = settings.discount;
  if (!Number.isInteger(percent) || percent < 1 || percent > 100 || !(endsAt instanceof Date) || !Number.isFinite(endsAt.getTime())) {
    throw new Error("Invalid discount configuration.");
  }
  return activeDiscount({ percent, endsAt: endsAt.toISOString() }, now);
}
