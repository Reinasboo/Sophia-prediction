import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { BRAND, SYMBOL_PATH, WORDMARK_PATH } from "../lib/brand";
const root = "public/brand";
function pngSize(path: string) {
  const bytes = readFileSync(`${root}/${path}`);
  assert.equal(bytes.subarray(1, 4).toString(), "PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
test("brand lockups are portable outlined vectors and raster exports preserve their intended dimensions", () => {
  for (const variant of ["on-dark", "on-light", "mono-ink", "mono-paper"]) {
    const svg = readFileSync(`${root}/logos/sophia-${variant}.svg`, "utf8");
    assert.ok(svg.includes(SYMBOL_PATH));
    assert.ok(svg.includes(WORDMARK_PATH));
    assert.ok(svg.includes("<mask"));
    assert.ok(!/<text|<image|<script|<foreignObject/.test(svg));
    assert.deepEqual(pngSize(`logos/sophia-${variant}.png`), [1184, 352]);
  }
  for (const size of [16, 32, 48, 180, 192, 512])
    assert.deepEqual(pngSize(`icons/sophia-icon-${size}.png`), [size, size]);
  assert.deepEqual(pngSize("social/sophia-open-graph.png"), [1200, 630]);
  assert.deepEqual(pngSize("social/sophia-cover.png"), [1500, 500]);
  assert.deepEqual(pngSize("social/sophia-square.png"), [1080, 1080]);
  const ico = readFileSync("app/favicon.ico");
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
});
test("brand manifest, design tokens and font notices are included in the handoff", () => {
  const tokens = JSON.parse(readFileSync(`${root}/brand-tokens.json`, "utf8"));
  assert.deepEqual(tokens.colors, BRAND.colors);
  const manifest = JSON.parse(readFileSync(`${root}/site.webmanifest`, "utf8"));
  assert.equal(manifest.theme_color, BRAND.colors.graphite);
  for (const icon of manifest.icons) assert.ok(existsSync("public" + icon.src));
  for (const font of ["manrope", "dm-sans"])
    assert.match(
      readFileSync(`${root}/fonts/${font}-OFL.txt`, "utf8"),
      /SIL OPEN FONT LICENSE/i,
    );
  assert.ok(existsSync(`${root}/guidelines/sophia-brand-guidelines.pdf`));
});
