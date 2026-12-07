// Extra live-app captures for the pitch and technical films: full-page scrolls and the traction page.
import { chromium } from "@playwright/test";
import fs from "node:fs";
const APP = "https://www.sophiax402.dev";
const out = "public/films/captures";
fs.mkdirSync(out, { recursive: true });
const { ids } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const b = await chromium.launch({ channel: "msedge" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const wait = (ms = 2200) => p.waitForTimeout(ms);
const go = async (path) => { await p.goto(APP + path, { waitUntil: "networkidle", timeout: 90000 }); await wait(); };

await go("/");
await p.screenshot({ path: `${out}/discover-full.png`, fullPage: true });
await go(`/arena/${ids.fed}`);
await p.screenshot({ path: `${out}/market-full.png`, fullPage: true });
await go("/traction");
await p.screenshot({ path: `${out}/traction.png`, fullPage: true });

const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(APP + "/", { waitUntil: "networkidle", timeout: 90000 });
await mp.waitForTimeout(2500);
await mp.screenshot({ path: `${out}/mobile-discover.png` });
await mp.goto(`${APP}/arena/${ids.fed}`, { waitUntil: "networkidle", timeout: 90000 });
await mp.waitForTimeout(2500);
await mp.screenshot({ path: `${out}/mobile-market.png` });
await b.close();
for (const f of fs.readdirSync(out)) {
  const buf = fs.readFileSync(`${out}/${f}`);
  console.log(f, buf.readUInt32BE(16) , buf.readUInt32BE(20));
}
