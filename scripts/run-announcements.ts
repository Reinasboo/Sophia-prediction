import { dispatchAnnouncements } from "../lib/announcements";
if (!process.argv.includes("--once"))
  throw Error(
    "Use --once to dispatch up to 10 queued announcements to explicitly connected destinations.",
  );
const outcomes = await dispatchAnnouncements();
console.log(
  JSON.stringify({
    processed: outcomes.length,
    statuses: outcomes.map((o) => o.status),
  }),
);
