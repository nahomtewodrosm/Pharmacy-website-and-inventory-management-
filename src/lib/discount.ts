export type Discount = { percent: number; endsAt: string };

export function activeDiscount(discount: Discount | null, now: number): Discount | null {
  if (!discount || !Number.isInteger(discount.percent) || discount.percent < 1 || discount.percent > 100 ||
      !Number.isFinite(Date.parse(discount.endsAt)) || Date.parse(discount.endsAt) <= now) return null;
  return discount;
}

