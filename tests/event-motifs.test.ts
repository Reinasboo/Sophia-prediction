import { test } from "node:test";
import assert from "node:assert/strict";
const { motifFor } = await import("../components/event-motifs");

test("market art picks a motif that matches the event in the question", () => {
  const cases: [string, string, string, string][] = [
    ["Will The Hunger Games: Sunrise on the Reaping be No. 1 at the box office again this weekend?", "New wide releases open on December 11.", "Culture", "screen"],
    ["Will Elsinore gross more than $8 million in its December 11–13 weekend?", "", "Culture", "screen"],
    ["Will Apple release iOS 27.2 to the public by December 16?", "", "Technology", "tech"],
    ["Will Take-Two (TTWO) close higher on December 11 than on December 10?", "", "Gaming", "candles"],
    ["Will Grand Theft Auto VI win Game of the Year at The Game Awards 2026?", "", "Gaming", "gaming"],
    ["Will Arsenal beat Bournemouth in the Premier League on December 13?", "", "Sports", "sport"],
    ["Will the Fed cut the federal funds target range at its December 8–9 meeting?", "", "Economics", "rates"],
    ["Will bitcoin trade above $48,000 on Coinbase at 00:00 UTC on December 11?", "", "Crypto", "candles"],
    ["Will a bill extending federal funding become law before the December 11 deadline?", "", "Politics", "ballot"],
    ["Will London Heathrow record at least 1 mm of rain on Saturday, December 12?", "", "Other", "weather"],
    ["Will the U.S. extend its pause on China maritime fees beyond January 9, 2027?", "", "Politics", "trade"],
    ["Will our team ship the release on Friday?", "", "Other", "calendar"],
  ];
  for (const [title, description, category, motif] of cases)
    assert.equal(motifFor({ title, description, category }), motif, title);
});
