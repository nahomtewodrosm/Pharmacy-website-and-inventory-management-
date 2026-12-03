export type VatMode = "inclusive" | "exclusive";

export function calculatePrice(unitPriceCents: number, quantity: number, prescriptionRequired: boolean, mode: VatMode) {
  if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 0 || !Number.isSafeInteger(quantity) || quantity < 1) {
    throw new Error("Invalid price or quantity.");
  }

  const enteredCents = unitPriceCents * quantity;
  if (!Number.isSafeInteger(enteredCents) || enteredCents > 1_000_000_000) throw new Error("Price is too large.");
  const vatPerUnit = prescriptionRequired ? 0 : mode === "inclusive"
    ? Math.round(unitPriceCents * 15 / 115)
    : Math.round(unitPriceCents * 15 / 100);
  const vatCents = vatPerUnit * quantity;
  const totalCents = mode === "exclusive" ? enteredCents + vatCents : enteredCents;
  return { netCents: totalCents - vatCents, vatCents, totalCents };
}

export function discountedPrice(unitPriceCents: number, quantity: number, prescriptionRequired: boolean, mode: VatMode, percent: number) {
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) throw new Error("Invalid discount percentage.");
  const originalUnitCents = calculatePrice(unitPriceCents, 1, prescriptionRequired, mode).totalCents;
  const discountedUnitCents = Math.round(originalUnitCents * (100 - percent) / 100);
  const amounts = percent === 0
    ? calculatePrice(unitPriceCents, quantity, prescriptionRequired, mode)
    : calculatePrice(discountedUnitCents, quantity, prescriptionRequired, "inclusive");
  return { ...amounts, originalUnitCents, discountedUnitCents, discountCents: (originalUnitCents - discountedUnitCents) * quantity, discountPercent: percent };
}
