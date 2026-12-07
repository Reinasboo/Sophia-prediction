// Captures crisp 2x stills of the live product for the demo film.
import { chromium } from "@playwright/test";
import fs from "node:fs";
const APP = "https://sophia-prediction.vercel.app";
const out = "public/demo/captures";
fs.mkdirSync(out, { recursive: true });
const ids = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).ids;
const pools = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).pools;
const b = await chromium.launch({ channel: "msedge" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const settle = (ms = 2200) => p.waitForTimeout(ms);
const shot = (name, opts = {}) => p.screenshot({ path: `${out}/${name}.png`, ...opts });

await p.goto(APP + "/", { waitUntil: "networkidle", timeout: 90000 });
// Put the Fed network in the spotlight for the hero shot.
const dots = await p.$$("[aria-label='Choose the network in the spotlight'] button");
for (const d of dots) {
  await d.click();
  await settle(900);
  const t = await p.$eval("#network-hero-title", (e) => e.textContent || "");
  if (t.startsWith("Will the Fed cut")) break;
}
await settle(1500);
await (await p.$("section[aria-labelledby=network-hero-title]")).screenshot({ path: `${out}/spotlight.png` });
await shot("discover-top");
await p.evaluate(() => document.querySelector(".arena-grid")?.scrollIntoView({ block: "start" }));
await p.evaluate(() => window.scrollBy(0, -140));
await settle(1200);
await shot("grid");

await p.goto(`${APP}/arena/${ids.fed}`, { waitUntil: "networkidle", timeout: 90000 });
await settle();
await shot("fed-market");
await p.getByRole("button", { name: "Evidence", exact: true }).click();
await settle(1500);
await p.evaluate(() => window.scrollBy(0, 420));
await settle(800);
await shot("fed-evidence");
await p.getByRole("button", { name: "Network", exact: true }).click();
await settle(2000);
await p.evaluate(() => window.scrollBy(0, 380));
await settle(1000);
await shot("fed-network");

await p.goto(`${APP}/arena/${ids["fed-combo"]}`, { waitUntil: "networkidle", timeout: 90000 });
await settle();
await shot("combo-top");
await p.getByRole("button", { name: "Network", exact: true }).click();
await settle(2000);
const rule = p.getByRole("heading", { name: "Every condition must happen." });
if (await rule.count()) {
  await rule.scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -160));
  await settle(800);
}
await shot("combo-rule");

const vault = pools.fed.vault;
await p.goto(`https://explorer.solana.com/address/${vault}?cluster=devnet`, { waitUntil: "networkidle", timeout: 90000 });
await settle(5000);
await shot("explorer-pool");
await b.close();
console.log("captured", fs.readdirSync(out).join(", "));
