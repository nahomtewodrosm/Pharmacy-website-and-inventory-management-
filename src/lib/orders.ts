export function deliveryFeeForItem(fulfillment: string, feeCents: number, quantity: number) {
  if (!Number.isSafeInteger(feeCents) || feeCents < 0 || !Number.isSafeInteger(quantity) || quantity < 1) throw new Error("Invalid delivery fee.");
  return fulfillment === "delivery" ? feeCents * quantity : 0;
}

export function canTransitionOrder(current: string, next: string, fulfillment: string) {
  const pending = current === "pending" || current === "reserved";
  return (pending && (next === "approved" || next === "declined")) ||
    (current === "approved" && (next === "ready" || (next === "on_the_way" && fulfillment === "delivery"))) ||
    (current === "ready" && next === "on_the_way" && fulfillment === "delivery");
}
