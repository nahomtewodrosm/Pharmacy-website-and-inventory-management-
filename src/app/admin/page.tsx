import { isAdmin } from "@/lib/auth";
import { AdminDashboard } from "@/components/admin-dashboard";
import { getCatalog } from "@/lib/catalog";
import { getDb, tenantId } from "@/lib/mongodb";
import { getPaymentAccounts } from "@/lib/settings";
import { AdminInbox } from "@/components/admin-inbox";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authenticated = await isAdmin();
  if (!authenticated) return <AdminDashboard authenticated={false} products={[]} sales={[]} discount={null} todayRevenue={0} todayItems={0} todayCount={0} />;
  const [{ products, discount }, db] = await Promise.all([getCatalog(), getDb()]);
  const now = new Date();
  const addis = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const start = new Date(Date.UTC(addis.getUTCFullYear(), addis.getUTCMonth(), addis.getUTCDate()) - 3 * 60 * 60 * 1000);
  const [records, totals, fees, orders, messages, accounts] = await Promise.all([
    db.collection("sales").find({ tenantId: tenantId() }).sort({ createdAt: -1 }).toArray(),
    db.collection("sales").aggregate<{ revenue: number; items: number; count: number }>([
      { $match: { tenantId: tenantId(), createdAt: { $gte: start, $lt: new Date(start.getTime() + 86400000) } } },
      { $group: { _id: null, revenue: { $sum: "$totalCents" }, items: { $sum: "$quantity" }, count: { $sum: 1 } } },
    ]).toArray(),
    db.collection("orders").aggregate<{ total: number }>([
      { $match: { tenantId: tenantId(), approvedAt: { $gte: start, $lt: new Date(start.getTime() + 86400000) } } },
      { $group: { _id: null, total: { $sum: "$deliveryFeeCents" } } },
    ]).toArray(),
    db.collection("orders").find({ tenantId: tenantId() }, { projection: { proof: 0 } }).sort({ createdAt: -1 }).toArray(),
    db.collection("contactMessages").find({ tenantId: tenantId() }).sort({ createdAt: -1 }).toArray(),
    getPaymentAccounts(),
  ]);
  const sales = records.map((sale) => ({
    id: sale._id.toString(), productName: String(sale.productName), quantity: Number(sale.quantity),
    totalCents: Number(sale.totalCents), createdAt: new Date(sale.createdAt).toISOString(),
    returnedQuantity: Number(sale.returnedQuantity || 0),
  }));
  const inboxOrders = orders.map((order) => ({
    id: order._id.toString(), customerName: String(order.customerName), phone: String(order.phone),
    fulfillment: String(order.fulfillment), address: String(order.address || ""), notes: String(order.notes || ""),
    totalCents: Number(order.totalCents), deliveryFeeCents: Number(order.deliveryFeeCents || 0),
    status: String(order.status), createdAt: new Date(order.createdAt).toISOString(),
    hasProof: Boolean(order.proofType),
    items: (order.items || []).map((item: { productName: string; quantity: number }) => ({ name: item.productName, quantity: item.quantity })),
  }));
  const contactMessages = messages.map((message) => ({
    id: message._id.toString(), name: String(message.name), contact: String(message.contact),
    message: String(message.message), createdAt: new Date(message.createdAt).toISOString(),
  }));
  return <><AdminDashboard authenticated products={products} sales={sales} discount={discount} todayRevenue={(totals[0]?.revenue ?? 0) + (fees[0]?.total ?? 0)} todayItems={totals[0]?.items ?? 0} todayCount={totals[0]?.count ?? 0} /><AdminInbox orders={inboxOrders} messages={contactMessages} accounts={accounts} /></>;
}
