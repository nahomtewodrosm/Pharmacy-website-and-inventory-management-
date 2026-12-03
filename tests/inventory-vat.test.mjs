import test from "node:test";
import assert from "node:assert/strict";
import { calculatePrice, discountedPrice } from "../src/lib/vat.ts";
import { expiryEnd } from "../src/lib/inventory.ts";
import { canTransitionOrder, deliveryFeeForItem } from "../src/lib/orders.ts";
import { activeDiscount } from "../src/lib/discount.ts";
import { paginateVisible, parseHiddenIds } from "../src/lib/paged-list.ts";

test("hidden records paginate three at a time without changing the source", () => {
  const records = Array.from({ length: 7 }, (_, i) => ({ id: String(i) }));
  assert.deepEqual(paginateVisible(records, [], 0).items.map((r) => r.id), ["0", "1", "2"]);
  assert.deepEqual(paginateVisible(records, ["1"], 1).items.map((r) => r.id), ["4", "5", "6"]);
  const hidden = records.map((r) => r.id);
  assert.deepEqual(paginateVisible(records, hidden, 2), { items: [], visibleCount: 0, hiddenCount: 7, page: 0, totalPages: 1 });
  assert.equal(paginateVisible(records, [], 2).items[0].id, "6");
  assert.equal(records.length, 7);
});

test("hidden list storage rejects corrupt values", () => {
  assert.deepEqual(parseHiddenIds('["one","two"]'), { ids: ["one", "two"], valid: true });
  assert.deepEqual(parseHiddenIds("unavailable"), { ids: [], valid: false });
  assert.deepEqual(parseHiddenIds('[1]'), { ids: [], valid: false });
});

test("inclusive and exclusive VAT use consistent per-unit rounding", () => {
  assert.deepEqual(calculatePrice(11500, 2, false, "inclusive"), { netCents: 20000, vatCents: 3000, totalCents: 23000 });
  assert.deepEqual(calculatePrice(10000, 2, false, "exclusive"), { netCents: 20000, vatCents: 3000, totalCents: 23000 });
  assert.equal(calculatePrice(101, 3, false, "exclusive").totalCents, calculatePrice(101, 1, false, "exclusive").totalCents * 3);
});

test("prescription items are exempt and invalid amounts are rejected", () => {
  assert.deepEqual(calculatePrice(10000, 3, true, "exclusive"), { netCents: 30000, vatCents: 0, totalCents: 30000 });
  assert.throws(() => calculatePrice(-1, 1, false, "inclusive"));
  assert.throws(() => calculatePrice(100, 0, false, "inclusive"));
});

test("batch expiry is at the end of the given Addis Ababa day", () => {
  assert.equal(expiryEnd("2026-02-28").toISOString(), "2026-02-28T21:00:00.000Z");
  assert.throws(() => expiryEnd("2026-02-30"));
  assert.throws(() => expiryEnd("2026-2-2"));
});

test("delivery fees apply per unit only for delivery", () => {
  assert.equal(deliveryFeeForItem("delivery", 250, 3), 750);
  assert.equal(deliveryFeeForItem("pickup", 250, 3), 0);
  assert.throws(() => deliveryFeeForItem("delivery", -1, 1));
});

test("order transitions require review and only delivery can go on the way", () => {
  assert.equal(canTransitionOrder("pending", "approved", "delivery"), true);
  assert.equal(canTransitionOrder("reserved", "declined", "pickup"), true);
  assert.equal(canTransitionOrder("pending", "ready", "delivery"), false);
  assert.equal(canTransitionOrder("declined", "approved", "delivery"), false);
  assert.equal(canTransitionOrder("approved", "on_the_way", "pickup"), false);
  assert.equal(canTransitionOrder("ready", "on_the_way", "delivery"), true);
});

test("discounts apply to the displayed VAT-inclusive price and round per unit", () => {
  const amounts = discountedPrice(10000, 3, false, "exclusive", 20);
  assert.equal(amounts.originalUnitCents, 11500);
  assert.equal(amounts.discountedUnitCents, 9200);
  assert.equal(amounts.totalCents, 27600);
  assert.equal(amounts.discountCents, 6900);
  assert.equal(amounts.netCents + amounts.vatCents, amounts.totalCents);
  assert.equal(discountedPrice(101, 3, false, "inclusive", 0).totalCents, calculatePrice(101, 3, false, "inclusive").totalCents);
  assert.equal(discountedPrice(101, 3, false, "inclusive", 100).totalCents, 0);
  assert.throws(() => discountedPrice(100, 1, false, "inclusive", 101));
});

test("discount ends exactly at its configured expiry", () => {
  const discount = { percent: 15, endsAt: "2030-01-01T00:00:00.000Z" };
  const expiry = Date.parse(discount.endsAt);
  assert.deepEqual(activeDiscount(discount, expiry - 1), discount);
  assert.equal(activeDiscount(discount, expiry), null);
});
