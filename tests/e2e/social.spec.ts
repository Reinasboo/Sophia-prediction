import { test, expect } from "@playwright/test";
function meta(html: string, name: string) {
  const tag = html.match(
    new RegExp(
      `<meta[^>]*(?:name|property)="${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`,
    ),
  )?.[0];
  return tag?.match(/content="([^"]*)"/)?.[1];
}
test("social crawlers receive preview metadata without running JavaScript and the logo favicon is served", async ({
  request,
}) => {
  for (const agent of [
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "LinkedInBot/1.0",
    "TelegramBot (like TwitterBot)",
    "Discordbot/2.0",
    "WhatsApp/2.0",
    "Slackbot-LinkExpanding 1.0",
  ]) {
    const response = await request.get("/", {
      headers: { "User-Agent": agent },
    });
    expect(response.status(), agent).toBe(200);
    const html = await response.text();
    expect(meta(html, "og:title"), agent).toContain("Sophia");
    expect(meta(html, "og:url"), agent).toMatch(/^https?:\/\//);
    expect(meta(html, "og:image"), agent).toMatch(
      /^https?:\/\/.*\/brand\/social\/sophia-open-graph.png$/,
    );
    expect(meta(html, "og:image:type"), agent).toBe("image/png");
    expect(meta(html, "og:image:width"), agent).toBe("1200");
    expect(meta(html, "og:image:height"), agent).toBe("630");
    expect(meta(html, "twitter:card"), agent).toBe("summary_large_image");
    expect(meta(html, "twitter:image:alt"), agent).toContain("Sophia");
    expect(html, agent).toContain("/icon.svg?v=sophia-1");
    expect(html, agent).toContain("/favicon.ico?v=sophia-1");
  }
  const picture = await request.get("/brand/social/sophia-open-graph.png");
  expect(picture.headers()["content-type"]).toContain("image/png");
  expect((await picture.body()).readUInt32BE(16)).toBe(1200);
  const icon = await request.get("/icon.svg?v=sophia-1");
  expect(icon.status()).toBe(200);
  expect(await icon.text()).toContain("mask");
  const ico = await request.get("/favicon.ico?v=sophia-1");
  expect(ico.status()).toBe(200);
  expect((await ico.body()).readUInt16LE(2)).toBe(1);
  const apple = await request.get("/apple-icon.png?v=sophia-1");
  expect(apple.status()).toBe(200);
  expect((await apple.body()).readUInt32BE(16)).toBe(180);
  const room = await request.get("/arena/social-preview-private", {
    headers: { "User-Agent": "facebookexternalhit/1.1" },
  });
  const html = await room.text();
  expect(meta(html, "og:title")).toBe("Forecast arena | Sophia");
  expect(meta(html, "robots")).toContain("noindex");
  expect(meta(html, "og:image")).toContain(
    "/brand/social/sophia-open-graph.png",
  );
});
