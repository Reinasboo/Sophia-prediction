import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-bets-"));
process.env.SOPHIA_SECRET = "chat-bet-tests-secret-0123456789abcdef";
delete process.env.DATABASE_URL;
const bets = await import("../lib/chat-bets");
const { betCard, usdcLabel } = await import("../lib/bet-card");
const { mutate, readState } = await import("../lib/store");
const { predictScheduleError } = await import("../lib/pool-lifecycle");

test("bet commands parse a question and an optional duration", () => {
  assert.deepEqual(bets.parseBet("/bet Will it rain on Saturday | 2d"), {
    question: "Will it rain on Saturday?",
    durationMs: 2 * 24 * 3600_000,
  });
  assert.equal(bets.parseBet("/bet@SophiaBot Will Arsenal win?").durationMs, bets.BET_DEFAULT_MS);
  assert.equal(bets.parseBet("/bet Will BTC close green? | 90m").durationMs, 90 * 60_000);
  assert.equal(bets.parseBet("/bet Will BTC close green? | 6").durationMs, 6 * 3600_000);
  assert.throws(() => bets.parseBet("/bet"), /Write the bet/);
  assert.throws(() => bets.parseBet("/bet Will it rain? | 30m"), /at least one hour/);
  assert.throws(() => bets.parseBet("/bet Will it rain? | 2w"), /up to 7 days/);
  assert.throws(() => bets.parseBet("/bet Will it rain? | soon"), /minutes, hours/);
});

test("every bet schedule fits PREDICT's funding and trading limits", () => {
  for (const ms of [bets.BET_MIN_MS, 6 * 3600_000, bets.BET_DEFAULT_MS, bets.BET_MAX_MS]) {
    const now = Date.now();
    const s = bets.betSchedule(ms, now);
    assert.equal(predictScheduleError(s.commitDeadline, s.deadline, now - 1000), null, `${ms}`);
  }
});

test("a chat bet becomes an invite-only market and a signed card", async () => {
  const { arena } = await bets.createChatBet({
    platform: "telegram",
    externalUserId: "4242",
    userName: "Ada",
    chatName: "Saturday five-a-side",
    text: "/bet Will we win on Saturday? | 3d",
  });
  assert.equal(arena.visibility, "private");
  assert.equal(arena.currency, "USDC");
  assert.equal(arena.group, "Saturday five-a-side");
  assert.equal(bets.validCardSignature(arena.id, bets.cardSignature(arena.id)), true);
  assert.equal(bets.validCardSignature(arena.id, "x".repeat(22)), false);
  assert.match(bets.cardImageUrl(arena.id), new RegExp(`/api/card/${arena.id}\\?s=`));
});

test("bet cards count only funded predictions, per side", async () => {
  const { arena } = await bets.createChatBet({
    platform: "discord",
    externalUserId: "77",
    userName: "Kemi",
    chatName: "Discord channel 0001",
    text: "/bet Will the match go to penalties?",
  });
  await mutate((s) => {
    s.profiles.push({ id: "p-tunde", name: "Tunde Bello", bio: "", points: 0, joined: new Date().toISOString() });
    const base = { arenaId: arena.id, hash: "h", sealed: "", created: new Date().toISOString(), updates: [], stake: 0 };
    const funding = (amountAtomic: string) => ({
      currency: "USDC" as const,
      cluster: "devnet" as const,
      amountAtomic,
      signature: "sig",
      vaultAddress: "vault",
    });
    s.predictions.push(
      { ...base, id: "a", userId: "p-tunde", funding: funding("15000000"), revealed: { side: "YES", confidence: 70, reason: "", salt: "" } },
      { ...base, id: "b", userId: "p-tunde", funding: funding("5500000"), revealed: { side: "NO", confidence: 60, reason: "", salt: "" } },
      { ...base, id: "c", userId: "p-tunde", revealed: { side: "NO", confidence: 60, reason: "", salt: "" } },
    );
  });
  const state = await readState();
  const card = betCard(state, state.arenas.find((a) => a.id === arena.id)!);
  assert.equal(card.yes.people, 1);
  assert.equal(card.no.people, 1, "unfunded predictions are not counted");
  assert.deepEqual(card.yes.names, ["Tunde"]);
  assert.equal(usdcLabel(card.yes.atomic), "15 USDC");
  assert.equal(usdcLabel(card.no.atomic), "5.50 USDC");
  assert.ok(card.yesShare! > 0.73 && card.yesShare! < 0.74);
  assert.equal(card.status, "Waiting for the pool to open");
});
