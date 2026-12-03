import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import { arenaCalendar } from "../lib/calendar";
import { radarEvents } from "../lib/radar";
test("calendar exports fold UTF-8 safely and escape content without exposing invite codes or sample events", () => {
  const s = seed(),
    at = new Date("2026-12-03T12:00:00Z"),
    arena = {
      ...s.arenas[0],
      id: "calendar-room",
      sample: false,
      title:
        "Private room, with; unicode \u{1FA90}?".repeat(10) +
        "\r\nBEGIN:VALARM",
      stage: "COMMITMENT_OPEN" as const,
      deadline: "2026-12-05T12:00:00Z",
      commitDeadline: "2026-12-04T12:00:00Z",
      invite: "never-export-this-secret",
      snapshot: undefined,
      resolution: undefined,
    };
  const result = arenaCalendar(
    [arena, { ...arena, id: "sample-room", sample: true }],
    "https://sophia.example",
    at,
  );
  assert.match(result, /BEGIN:VCALENDAR\r\n/);
  assert.match(result, /DTSTART:20261204T120000Z/);
  assert.ok(!result.includes(arena.invite));
  assert.ok(!result.includes("sample-room"));
  assert.equal((result.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.ok(
    result.split("\r\n").every((line) => Buffer.byteLength(line) <= 75),
  );
  const unfolded = result.replace(/\r\n /g, "");
  assert.match(unfolded, /\\nBEGIN:VALARM/);
  assert.ok(unfolded.includes("\u{1FA90}"));
  assert.ok(!result.includes("\r\nBEGIN:VALARM\r\nBEGIN"));
  assert.equal(
    (
      arenaCalendar(
        [{ ...arena, stage: "VOIDED" }],
        "https://sophia.example",
        at,
      ).match(/BEGIN:VEVENT/g) || []
    ).length,
    0,
  );
});
test("source radar rejects closed, malformed, past and nonbinary events before presenting source URLs", async () => {
  const event = {
    id: "123",
    slug: "official-question",
    title: "Will this source event resolve YES?",
    endDate: new Date(Date.now() + 86400000).toISOString(),
    closed: false,
    markets: [{ closed: false, outcomes: '["Yes","No"]' }],
  };
  const result = await radarEvents(async (input) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://gamma-api.polymarket.com");
    assert.equal(url.searchParams.get("closed"), "false");
    return Response.json([
      event,
      { ...event, id: "closed", closed: true },
      { ...event, id: "expired", endDate: "2020-01-01T00:00:00Z" },
      { ...event, id: "unsafe", slug: "../private" },
      {
        ...event,
        id: "nonbinary",
        markets: [{ closed: false, outcomes: '["A","B"]' }],
      },
    ]);
  });
  assert.equal(result.events.length, 1);
  assert.equal(
    result.events[0].url,
    "https://polymarket.com/event/official-question",
  );
  await assert.rejects(
    () => radarEvents(async () => Response.json({ error: "bad" })),
    /Invalid/,
  );
});
