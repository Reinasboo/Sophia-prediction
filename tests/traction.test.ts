import { test } from "node:test";
import assert from "node:assert/strict";
const { traction, isTeamProfile } = await import("../lib/traction");

const profile = (id: string, name: string, wallet?: string) => ({ id, name, bio: "", points: 0, joined: "2026-12-07T00:00:00Z", wallet });
const funding = (amountAtomic: string) => ({ currency: "USDC" as const, cluster: "devnet" as const, amountAtomic, signature: "s", vaultAddress: "v" });

test("team and test accounts are never counted as users", () => {
  assert.equal(isTeamProfile({ name: "Ada (test)" }), true);
  assert.equal(isTeamProfile({ name: "Claude (Sophia team)" }), true);
  assert.equal(isTeamProfile({ name: "Someone", wallet: "BnmiGEG4iVdWkZWvo3V7VhdLXHLa9obDrinnmupgaaQ" }), true);
  assert.equal(isTeamProfile({ name: "Testa Rossa" }), false);
});

test("traction separates real users from team activity and counts only funded, applied work", () => {
  const state = {
    profiles: [
      profile("u1", "Chioma", "UserWallet1111111111111111111111111111111"),
      profile("u2", "Dele"),
      profile("t1", "Ada (test)", "5gGN9CFL13HPgUAjyQfUragVodsPsNkASKPGakt4NtgY"),
    ],
    arenas: [
      { id: "a1", creatorId: "u1" },
      { id: "a2", creatorId: "t1" },
      { id: "s", creatorId: "u1", sample: true },
    ],
    predictions: [
      { userId: "u1", arenaId: "a1", funding: funding("25000000") },
      { userId: "u2", arenaId: "a1" },
      { userId: "t1", arenaId: "a1", funding: funding("10000000") },
    ],
    transactionIntents: [
      { userId: "u1", kind: "buy-yes", status: "APPLIED", summary: { amountAtomic: "5000000" } },
      { userId: "u1", kind: "buy-no", status: "FAILED", summary: { amountAtomic: "9000000" } },
      { userId: "u1", kind: "sell-yes", status: "APPLIED", summary: { amountAtomic: "1000000" } },
      { userId: "t1", kind: "buy-yes", status: "APPLIED", summary: { amountAtomic: "4000000" } },
    ],
  } as unknown as Parameters<typeof traction>[0];
  const t = traction(state);
  assert.equal(t.users.people, 2);
  assert.equal(t.users.walletsVerified, 1);
  assert.equal(t.users.marketsCreated, 1);
  assert.equal(t.users.fundedPredictions, 1);
  assert.equal(t.users.fundedUsdc, 25);
  assert.equal(t.users.trades, 2, "failed transactions are not trades");
  assert.equal(t.users.tradeUsdc, 5);
  assert.equal(t.users.protocolFeesUsdc, 0.1);
  assert.equal(t.users.activeWallets, 1);
  assert.equal(t.team.people, 1);
  assert.equal(t.team.fundedUsdc, 10);
  assert.equal(t.team.trades, 1);
});
