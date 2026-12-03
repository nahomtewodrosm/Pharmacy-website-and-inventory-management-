import { MongoClient } from "mongodb";

const { MONGODB_URI, MONGODB_DB, TENANT_ID, SEED_DEMO_DATA } = process.env;
if (!MONGODB_URI || !MONGODB_DB || !TENANT_ID || SEED_DEMO_DATA !== "true") {
  throw new Error("Set MONGODB_URI, MONGODB_DB, TENANT_ID and SEED_DEMO_DATA=true in .env.local.");
}

const products = [
  { name: "Vitamin C 1000mg", category: "Vitamins & supplements", description: "Daily immune support · 30 tablets", priceCents: 48500, stock: 24, image: "vitamin", tag: "BESTSELLER" },
  { name: "Paracetamol 500mg", category: "Pain relief", description: "Pain & fever relief · 20 tablets", priceCents: 8500, stock: 18, image: "pain", tag: "EVERYDAY ESSENTIAL" },
  { name: "Daily Mineral Sunscreen", category: "Skin & personal care", description: "Broad spectrum SPF 50 · 50 ml", priceCents: 92000, stock: 4, image: "skin", tag: "LOW STOCK" },
  { name: "Gentle Oral Care", category: "Skin & personal care", description: "Everyday oral care · 100 ml", priceCents: 24500, stock: 12, image: "oral", tag: "NEW ARRIVAL" },
  { name: "Zinc Supplement", category: "Vitamins & supplements", description: "Everyday wellness · 30 tablets", priceCents: 32000, stock: 15, image: "zinc" },
  { name: "First Aid Essentials", category: "First aid", description: "Care for life's little moments", priceCents: 65000, stock: 0, image: "firstaid" },
];

const client = new MongoClient(MONGODB_URI);
try {
  await client.connect();
  const collection = client.db(MONGODB_DB).collection("products");
  if (await collection.countDocuments({ tenantId: TENANT_ID })) {
    throw new Error("This tenant already has products. Seed only an empty demonstration tenant.");
  }
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      if (await collection.countDocuments({ tenantId: TENANT_ID }, { session })) throw new Error("This tenant already has products.");
      const result = await collection.insertMany(products.map((product) => ({
        ...product, tenantId: TENANT_ID, active: true, lowStockThreshold: 5, prescriptionRequired: false,
      })), { session });
      const expiry = new Date();
      expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
      const demoBatches = products.flatMap((product, index) => product.stock > 0 ? [{
        tenantId: TENANT_ID, productId: result.insertedIds[index], batchNumber: "DEMO-NOT-FOR-SALE",
        expiresAt: expiry, quantity: product.stock, receivedQuantity: product.stock, createdAt: new Date(),
      }] : []);
      if (demoBatches.length) await client.db(MONGODB_DB).collection("batches").insertMany(demoBatches, { session });
    });
  } finally { await session.endSession(); }
  console.log("Inserted sample products. These are demonstration data, not a real medicine catalog.");
} finally {
  await client.close();
}
