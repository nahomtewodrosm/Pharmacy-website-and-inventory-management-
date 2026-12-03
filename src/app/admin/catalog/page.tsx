import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getDb, tenantId } from "@/lib/mongodb";
import { getVatMode } from "@/lib/settings";
import { CatalogManager, type AdminProduct, type BatchView } from "@/components/catalog-manager";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  if (!(await isAdmin())) redirect("/admin");
  const [db, vatMode] = await Promise.all([getDb(), getVatMode()]);
  const [records, batches] = await Promise.all([
    db.collection("products").find({ tenantId: tenantId() }).sort({ name: 1 }).toArray(),
    db.collection("batches").find({ tenantId: tenantId() }).sort({ expiresAt: 1 }).toArray(),
  ]);
  const products: AdminProduct[] = records.map((p) => ({
    id: p._id.toString(), name: p.name, category: p.category, description: p.description,
    priceCents: p.priceCents, deliveryFeeCents: p.deliveryFeeCents ?? 0, lowStockThreshold: p.lowStockThreshold,
    prescriptionRequired: p.prescriptionRequired, active: p.active, image: p.image,
  }));
  const batchViews: BatchView[] = batches.map((b) => ({
    id: b._id.toString(), productId: b.productId.toString(), batchNumber: b.batchNumber,
    expiryDate: new Date(new Date(b.expiresAt).getTime() - 21 * 60 * 60 * 1000).toISOString().slice(0, 10),
    expired: new Date(b.expiresAt) <= new Date(), quantity: b.quantity,
  }));
  return <CatalogManager products={products} batches={batchViews} initialVatMode={vatMode} />;
}
