import { test } from "node:test";
import assert from "node:assert/strict";
const { dueReminders } = await import("../lib/reminders");

const H = 3600_000;
const now = Date.parse("2026-12-08T12:00:00Z");
const iso = (offset: number) => new Date(now + offset).toISOString();
const arena = (over: Record<string, unknown>) => ({
  id: "a",
  title: "Will it rain?",
  currency: "USDC",
  stage: "COMMITMENT_OPEN",
  creatorId: "creator",
  members: ["creator", "ann", "ben"],
  created: iso(-2 * H),
  commitDeadline: iso(30 * 60_000),
  deadline: iso(5 * H),
  ...over,
});
const kinds = (state: object) =>
  dueReminders(state as never, now).map((r) => `${r.kind}:${r.userId}`).sort();

test("funding-soon goes only to members who have not funded, within the last hour", () => {
  const state = {
    arenas: [arena({ vaultAddress: "v" })],
    predictions: [{ arenaId: "a", userId: "ann", funding: { amountAtomic: "1" } }],
  };
  assert.deepEqual(kinds(state), ["funding-soon:ben", "funding-soon:creator"]);
  const later = { ...state, arenas: [arena({ vaultAddress: "v", commitDeadline: iso(3 * H) })] };
  assert.deepEqual(kinds(later), []);
});

test("creators are told when a pool is missing, ready to launch, or due to resolve", () => {
  assert.deepEqual(kinds({ arenas: [arena({})], predictions: [] }), ["pool-missing:creator"]);
  assert.deepEqual(
    kinds({ arenas: [arena({ vaultAddress: "v", commitDeadline: iso(-H) })], predictions: [] }),
    ["launch-ready:creator"],
  );
  assert.deepEqual(
    kinds({ arenas: [arena({ vaultAddress: "v", marketAddress: "m", commitDeadline: iso(-5 * H), deadline: iso(-H) })], predictions: [] }),
    ["resolve-due:creator"],
  );
});

test("trading-open reaches every member; resolved reaches only funded members", () => {
  const trading = { arenas: [arena({ vaultAddress: "v", marketAddress: "m", commitDeadline: iso(-H) })], predictions: [] };
  assert.deepEqual(kinds(trading), ["trading-open:ann", "trading-open:ben", "trading-open:creator"]);
  const resolved = {
    arenas: [arena({ vaultAddress: "v", marketAddress: "m", deadline: iso(-H), commitDeadline: iso(-2 * H), resolution: { side: "YES" } })],
    predictions: [{ arenaId: "a", userId: "ben", funding: { amountAtomic: "1" } }],
  };
  assert.deepEqual(kinds(resolved), ["resolved:ben"]);
});

test("examples and voided markets never send reminders", () => {
  assert.deepEqual(kinds({ arenas: [arena({ sample: true }), arena({ id: "b", stage: "VOIDED" })], predictions: [] }), []);
});
