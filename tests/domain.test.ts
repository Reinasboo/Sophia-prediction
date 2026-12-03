import { test } from "node:test";
import assert from "node:assert/strict";
import { brier, accuracy, settlePrice, type Observation } from "../lib/domain";
test("Brier measures confidence against the outcome independently of stake", () => {
  assert.equal(brier(0.72, true), (0.72 - 1) ** 2);
  assert.equal(brier(0, false), 0);
  assert.equal(brier(1, false), 1);
  assert.throws(() => brier(1.1, true));
  assert.throws(() => brier(NaN, true));
});
test("accuracy always includes its sample size and handles an empty sample", () => {
  assert.deepEqual(accuracy([]), { value: null, n: 0 });
  assert.deepEqual(accuracy([true, true, false]), { value: 2 / 3, n: 3 });
});
const ref: Observation = {
  asset: "BTC",
  feedId: "btc",
  price: "10000000000",
  expo: -5,
  conf: "100",
  publishTime: 1000,
  retrievedAt: 1001,
};
test("price settlement is exact across different exponents", () => {
  assert.equal(
    settlePrice(
      ref,
      { ...ref, price: "100001000", expo: -3, publishTime: 1900 },
      1000,
      900,
    ),
    "UP",
  );
  assert.equal(
    settlePrice(
      ref,
      { ...ref, price: "9999900000", publishTime: 1900 },
      1000,
      900,
    ),
    "DOWN",
  );
  assert.equal(
    settlePrice(
      ref,
      { ...ref, price: "100000000", expo: -3, publishTime: 1900 },
      1000,
      900,
    ),
    "VOID",
  );
});
test("stale, early, uncertain, mismatched and nonpositive prices never settle", () => {
  for (const ending of [
    { ...ref, publishTime: 1899 },
    { ...ref, publishTime: 1961 },
    { ...ref, publishTime: 1900, conf: "900000000" },
    { ...ref, publishTime: 1900, asset: "ETH" },
    { ...ref, publishTime: 1900, price: "0" },
  ])
    assert.throws(() => settlePrice(ref, ending, 1000, 900));
});
