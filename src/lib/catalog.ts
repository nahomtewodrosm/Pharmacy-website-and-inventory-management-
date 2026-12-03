import { getDb, tenantId } from "@/lib/mongodb";
import type { Product } from "@/lib/product";
import { getDiscount, getVatMode } from "@/lib/settings";
import type { Discount } from "@/lib/discount";
import { discountedPrice } from "@/lib/vat";

export const demoProducts: Product[] = [
  { id: "vitamin-c", name: "Vitamin C 1000mg", category: "Vitamins & supplements", description: "Daily immune support · 30 tablets", priceCents: 48500, stock: 24, lowStockThreshold: 5, prescriptionRequired: false, image: "vitamin", tag: "BESTSELLER" },
  { id: "paracetamol", name: "Paracetamol 500mg", category: "Pain relief", description: "Pain & fever relief · 20 tablets", priceCents: 8500, stock: 18, lowStockThreshold: 5, prescriptionRequired: false, image: "pain", tag: "EVERYDAY ESSENTIAL" },
  { id: "sunscreen", name: "Daily Mineral Sunscreen", category: "Skin & personal care", description: "Broad spectrum SPF 50 · 50 ml", priceCents: 92000, stock: 4, lowStockThreshold: 5, prescriptionRequired: false, image: "skin", tag: "LOW STOCK" },
  { id: "oral-care", name: "Gentle Oral Care", category: "Skin & personal care", description: "Everyday oral care · 100 ml", priceCents: 24500, stock: 12, lowStockThreshold: 5, prescriptionRequired: false, image: "oral", tag: "NEW ARRIVAL" },
  { id: "zinc", name: "Zinc Supplement", category: "Vitamins & supplements", description: "Everyday wellness · 30 tablets", priceCents: 32000, stock: 15, lowStockThreshold: 5, prescriptionRequired: false, image: "zinc" },
  { id: "first-aid", name: "First Aid Essentials", category: "First aid", description: "Care for life's little moments", priceCents: 65000, stock: 0, lowStockThreshold: 5, prescriptionRequired: false, image: "firstaid" },
];

export async function getCatalog(): Promise<{ products: Product[]; demo: boolean; discount: Discount | null }> {
  if (!process.env.MONGODB_URI) return { products: demoProducts, demo: true, discount: null };
  const [db, vatMode, discount] = await Promise.all([getDb(), getVatMode(), getDiscount()]);
  const records = await db.collection("products").find({ tenantId: tenantId(), active: true }).sort({ name: 1 }).toArray();
  const batches = await db.collection("batches").aggregate<{ _id: string; stock: number }>([
    { $match: { tenantId: tenantId(), expiresAt: { $gt: new Date() }, quantity: { $gt: 0 } } },
    { $group: { _id: "$productId", stock: { $sum: "$quantity" } } },
  ]).toArray();
  const stockByProduct = new Map(batches.map((batch) => [batch._id.toString(), batch.stock]));
  return {
    demo: false, discount,
    products: records.map((item) => {
      const amounts = discountedPrice(item.priceCents, 1, item.prescriptionRequired, vatMode, discount?.percent ?? 0);
      return ({
      id: item._id.toString(),
      name: item.name,
      category: item.category,
      description: item.description,
      priceCents: amounts.totalCents,
      originalPriceCents: amounts.originalUnitCents,
      enteredPriceCents: item.priceCents,
      deliveryFeeCents: item.deliveryFeeCents ?? 0,
      stock: stockByProduct.get(item._id.toString()) ?? 0,
      lowStockThreshold: item.lowStockThreshold,
      prescriptionRequired: item.prescriptionRequired,
      image: item.image,
      tag: item.tag,
    }); }),
  };
}

