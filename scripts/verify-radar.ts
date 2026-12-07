import { radarEvents } from "../lib/radar";
import { writeFileSync, mkdirSync } from "node:fs";
try {
  const feed = await radarEvents();
  const report = {
    checkedAt: feed.retrievedAt,
    source: feed.source,
    count: feed.events.length,
    first: feed.events[0] || null,
  };
  mkdirSync(".data", { recursive: true });
  writeFileSync(
    ".data/radar-verification.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: (e as Error).message }));
  process.exitCode = 1;
}
