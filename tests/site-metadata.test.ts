import { test } from "node:test";
import assert from "node:assert/strict";
import { pageMetadata, routeMetadata } from "../lib/site-metadata";
test("social metadata uses absolute canonical URLs and portable logo-led images", () => {
  const old = process.env.APP_URL;
  process.env.APP_URL = "https://sophia.example/deployment-path?ignored=true";
  try {
    const metadata = pageMetadata("/groups");
    assert.equal(
      String(metadata.alternates?.canonical),
      "https://sophia.example/groups",
    );
    const og = metadata.openGraph as {
      images: {
        url: URL;
        secureUrl?: URL;
        width: number;
        height: number;
        type: string;
        alt: string;
      }[];
      url: URL;
    };
    assert.equal(og.images.length, 2);
    assert.equal(og.images[0].type, "image/png");
    assert.equal(og.images[0].width, 1200);
    assert.equal(og.images[0].height, 630);
    assert.match(og.images[0].alt, /Sophia/);
    assert.equal(String(og.images[0].secureUrl), String(og.images[0].url));
    assert.equal(String(og.url), "https://sophia.example/groups");
    assert.equal(
      (metadata.twitter as { card: string }).card,
      "summary_large_image",
    );
  } finally {
    if (old === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = old;
  }
});
test("private routes expose generic share metadata and stay out of search results", () => {
  const metadata = routeMetadata("/arena/private-room-id");
  assert.equal(metadata.title, "Forecast arena | Sophia");
  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.equal(
    routeMetadata("/leaderboard").title,
    "Forecasting leaderboard | Sophia",
  );
});
