import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-link-tests-"));
const { mutate, readState, db, hash } = await import("../lib/store");
const {
  prepareAccountLink,
  bindAccountLink,
  approveAccountLink,
  listAccountLinks,
  mergeAccountRecords,
} = await import("../lib/account-links");
const { canonicalProfile } = await import("../lib/domain");
const { publicState } = await import("../lib/services");
test("platform linking requires both a verified external identity and explicit web approval", async () => {
  await mutate((s) => {
    s.profiles.push(
      {
        id: "link-web",
        name: "Web forecaster",
        bio: "",
        points: 1000,
        joined: new Date().toISOString(),
      },
      {
        id: "link-telegram",
        name: "Telegram forecaster",
        bio: "",
        points: 900,
        joined: new Date().toISOString(),
      },
    );
  });
  await db
    .prepare("INSERT INTO platform_accounts VALUES(?,?,?)")
    .run("telegram", "12345678", "link-telegram");
  const request = await prepareAccountLink("link-web", "telegram");
  await assert.rejects(() =>
    approveAccountLink("link-web", hash(request.code)),
  );
  await assert.rejects(() =>
    bindAccountLink(request.code, "discord", "12345678", "Wrong platform"),
  );
  await bindAccountLink(
    request.code,
    "telegram",
    "12345678",
    "Verified Telegram name",
  );
  await assert.rejects(() =>
    bindAccountLink(request.code, "telegram", "87654321", "Another account"),
  );
  await assert.rejects(() =>
    approveAccountLink("link-telegram", hash(request.code)),
  );
  const pending = await listAccountLinks("link-web");
  assert.equal(pending.requests.length, 1);
  assert.equal(pending.requests[0].external_name, "Verified Telegram name");
  await approveAccountLink("link-web", hash(request.code));
  const s = await readState();
  assert.equal(canonicalProfile(s, "link-telegram"), "link-web");
  assert.equal(s.profiles.find((p) => p.id === "link-web")!.points, 1000);
  assert.equal((await listAccountLinks("link-web")).accounts.length, 1);
  await assert.rejects(() =>
    approveAccountLink("link-web", hash(request.code)),
  );
  const visible = await publicState("link-web");
  assert.equal("accountMerges" in visible, false);
  assert.equal(
    visible.profiles.some((p) => p.id === "link-telegram"),
    false,
  );
});
test("expired link codes and overlapping original histories cannot be claimed or rewritten", async () => {
  const code = await prepareAccountLink("link-web", "discord");
  await db
    .prepare("UPDATE platform_links SET expires=? WHERE token_hash=?")
    .run(Date.now() - 1, hash(code.code));
  await assert.rejects(() =>
    bindAccountLink(code.code, "discord", "111222333", "Expired identity"),
  );
  const s = await readState();
  s.profiles.push(
    {
      id: "conflict-a",
      name: "First profile",
      bio: "",
      points: 1000,
      wallet: "first-wallet",
      joined: new Date().toISOString(),
    },
    {
      id: "conflict-b",
      name: "Second profile",
      bio: "",
      points: 1000,
      wallet: "second-wallet",
      joined: new Date().toISOString(),
    },
  );
  assert.throws(
    () => mergeAccountRecords(s, "conflict-a", "conflict-b", "discord"),
    /different verified wallets/,
  );
  s.profiles.find((p) => p.id === "conflict-a")!.wallet = undefined;
  s.predictions.push(
    {
      id: "c-a",
      userId: "conflict-a",
      arenaId: "same-arena",
      hash: "a",
      sealed: "sealed",
      created: new Date().toISOString(),
      updates: [],
      stake: 100,
    },
    {
      id: "c-b",
      userId: "conflict-b",
      arenaId: "same-arena",
      hash: "b",
      sealed: "sealed",
      created: new Date().toISOString(),
      updates: [],
      stake: 100,
    },
  );
  assert.throws(
    () => mergeAccountRecords(s, "conflict-a", "conflict-b", "discord"),
    /same market/,
  );
  assert.equal(s.predictions[0].hash === undefined, false);
  assert.equal(
    s.profiles.find((p) => p.id === "conflict-a")!.mergedInto,
    undefined,
  );
});
