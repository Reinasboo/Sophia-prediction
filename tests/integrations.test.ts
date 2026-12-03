import { test } from "node:test";
import assert from "node:assert/strict";
import { polymarketReference } from "../lib/integrations";
test("market refresh fixes the provider and validates identity, binary price, and source closure", async () => {
  const original = globalThis.fetch;
  let payload: Record<string, unknown> = {
    id: "123",
    outcomes: '["No","Yes"]',
    outcomePrices: '["0.72","0.28"]',
    closed: false,
  };
  globalThis.fetch = async (input) => {
    assert.equal(String(input), "https://gamma-api.polymarket.com/markets/123");
    return Response.json(payload);
  };
  try {
    const ref = await polymarketReference("123");
    assert.equal(ref.crowd, 28.000000000000004);
    assert.equal(ref.referenceClosed, false);
    assert.ok(Date.parse(ref.crowdAt));
    payload.closed = true;
    assert.equal((await polymarketReference("123")).referenceClosed, true);
    for (const bad of [
      { id: "124" },
      { outcomePrices: '[".2",null]' },
      { outcomePrices: '[".2","1.5"]' },
      { outcomes: '["No","Maybe"]' },
      { closed: undefined },
    ]) {
      const saved = { ...payload };
      Object.assign(payload, bad);
      await assert.rejects(() => polymarketReference("123"));
      payload = saved;
    }
    await assert.rejects(() => polymarketReference("../private"));
  } finally {
    globalThis.fetch = original;
  }
});
