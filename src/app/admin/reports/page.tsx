import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";
import { Reports, type ReportRow, type ReturnableSale, type TopProduct } from "@/components/reports";

export const dynamic = "force-dynamic";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const requested = (await searchParams).period;
  const period = requested === "week" || requested === "month" ? requested : "day";
  const db = await getDb();
  const tenant = tenantId();
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - (period === "day" ? 30 : period === "week" ? 84 : 365));
  const group = { $dateTrunc: { date: "$createdAt", unit: period, timezone: "Africa/Addis_Ababa", ...(period === "week" ? { startOfWeek: "monday" } : {}) } };
  const [sales, refunds, recent, top, deliveryFees] = await Promise.all([
    db.collection("sales").aggregate<{ _id: Date; total: number; quantity: number }>([
      { $match: { tenantId: tenant, createdAt: { $gte: start } } },
      { $group: { _id: group, total: { $sum: "$totalCents" }, quantity: { $sum: "$quantity" } } },
      { $sort: { _id: -1 } },
    ]).toArray(),
    db.collection("returns").aggregate<{ _id: Date; total: number; quantity: number }>([
      { $match: { tenantId: tenant, createdAt: { $gte: start } } },
      { $group: { _id: group, total: { $sum: "$totalCents" }, quantity: { $sum: "$quantity" } } },
    ]).toArray(),
    db.collection("sales").find({ tenantId: tenant }).sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection("sales").aggregate<{ _id: string; name: string; quantity: number; total: number }>([
      { $match: { tenantId: tenant, createdAt: { $gte: start } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$productId", name: { $first: "$productName" }, quantity: { $sum: "$quantity" }, total: { $sum: "$totalCents" } } },
      { $sort: { quantity: -1, name: 1 } }, { $limit: 5 },
    ]).toArray(),
    db.collection("orders").aggregate<{ _id: Date; total: number }>([
      { $match: { tenantId: tenant, approvedAt: { $gte: start } } },
      { $group: { _id: { $dateTrunc: { date: "$approvedAt", unit: period, timezone: "Africa/Addis_Ababa", ...(period === "week" ? { startOfWeek: "monday" } : {}) } }, total: { $sum: "$deliveryFeeCents" } } },
    ]).toArray(),
  ]);
  const rows = new Map<string, ReportRow>();
  for (const sale of sales) {
    const key = sale._id.toISOString();
    rows.set(key, { date: key, sales: sale.total, refunds: 0, items: sale.quantity });
  }
  for (const refund of refunds) {
    const key = refund._id.toISOString();
    const row = rows.get(key) || { date: key, sales: 0, refunds: 0, items: 0 };
    row.refunds = refund.total;
    rows.set(key, row);
  }
  for (const fee of deliveryFees) {
    const key = fee._id.toISOString();
    const row = rows.get(key) || { date: key, sales: 0, refunds: 0, items: 0 };
    row.sales += fee.total;
    rows.set(key, row);
  }
  const returnableSales: ReturnableSale[] = recent.filter((s) => Array.isArray(s.allocations) && (s.returnedQuantity || 0) < s.quantity).map((s) => ({
    id: s._id.toString(), productName: s.productName, quantity: s.quantity,
    returnedQuantity: s.returnedQuantity || 0, createdAt: new Date(s.createdAt).toISOString(),
  }));
  const topProducts: TopProduct[] = top.map((p) => ({ id: p._id.toString(), name: p.name, quantity: p.quantity, total: p.total }));
  return <Reports period={period} rows={Array.from(rows.values()).sort((a, b) => b.date.localeCompare(a.date))} sales={returnableSales} topProducts={topProducts} />;
}
