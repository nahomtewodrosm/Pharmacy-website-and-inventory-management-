import { Storefront } from "@/components/storefront";
import { getCatalog } from "@/lib/catalog";
import { getPaymentAccounts } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { products, demo, discount } = await getCatalog();
  const accounts = demo ? { cbe: "", telebirr: "" } : await getPaymentAccounts();
  return <Storefront initialProducts={products} demo={demo} accounts={accounts} initialDiscount={discount} />;
}
