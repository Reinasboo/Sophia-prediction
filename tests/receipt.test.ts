import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import { receiptSvg } from "../lib/receipt";
test("share receipts escape user-controlled text and identify illustrative data", () => {
  const a = seed().arenas[0];
  a.title = 'Will <script>alert("x")</script> & other text appear?';
  const svg = receiptSvg(a, undefined, '<img onerror="x">');
  assert.equal(svg.includes("<script>"), false);
  assert.equal(svg.includes("<img "), false);
  assert.ok(svg.includes("&lt;script&gt;"));
  assert.ok(svg.includes("ILLUSTRATIVE ARENA"));
  assert.ok(svg.includes('width="1200"'));
});
