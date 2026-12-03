export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  priceCents: number;
  originalPriceCents?: number;
  deliveryFeeCents?: number;
  enteredPriceCents?: number;
  stock: number;
  lowStockThreshold: number;
  prescriptionRequired: boolean;
  image: string;
  tag?: string;
};

export function formatPrice(cents: number) {
  return `ETB ${(cents / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
