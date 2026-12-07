// Recaptures the market grid (cards with event art) from the live app.
import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "msedge" });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
await p.goto("https://sophia-prediction.vercel.app/", { waitUntil: "networkidle", timeout: 90000 });
await p.waitForTimeout(2500);
const heading = p.getByRole("heading", { name: /All markets/ }).first();
await heading.scrollIntoViewIfNeeded();
await p.evaluate(() => {
  const h = [...document.querySelectorAll("h2")].find((e) => e.textContent?.startsWith("All markets"));
  if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 40);
});
await p.waitForTimeout(1500);
await p.screenshot({ path: process.argv[2] });
await b.close();
console.log("saved", process.argv[2]);
