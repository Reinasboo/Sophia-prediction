import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-developer-"));
const { mutate, readState } = await import("../lib/store");
const {
  createDeveloperKey,
  listDeveloperKeys,
  revokeDeveloperKey,
  authenticateDeveloper,
  developerArenaPage,
} = await import("../lib/developer-api");
const { publicState } = await import("../lib/services");
const { findSimilarMarkets } = await import("../lib/market-similarity");
test("developer keys are hashed, scoped, expiring, revocable, and restricted to visible rooms", async () => {
  await mutate((s) => {
    for (const id of ["api-owner", "api-stranger"])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        points: 1000,
        joined: new Date().toISOString(),
      });
    const a = {
      ...s.arenas[0],
      id: "private-api-room",
      title: "Will the private glacier observatory publish its 2026 result?",
      visibility: "private" as const,
      sample: false,
      members: ["api-owner"],
    };
    s.arenas.push(a);
  });
  const key = await createDeveloperKey("api-owner", "Read dashboard", [
    "arenas:read",
  ]);
  assert.match(key.token, /^sophia_[a-f0-9]{64}$/);
  const stored = (await readState()).developerKeys![0];
  assert.notEqual(stored.hash, key.token);
  const listed = await listDeveloperKeys("api-owner");
  assert.ok(!("hash" in listed[0]));
  assert.ok(!("developerKeys" in (await publicState("api-owner"))));
  assert.equal(
    await authenticateDeveloper(`Bearer ${key.token}`, "arenas:read"),
    "api-owner",
  );
  await assert.rejects(
    () => authenticateDeveloper(`Bearer ${key.token}`, "profile:read"),
    /scope/,
  );
  const owner = await developerArenaPage("api-owner", 0, 100),
    stranger = await developerArenaPage("api-stranger", 0, 100);
  assert.ok(owner.data.some((a) => a.id === "private-api-room"));
  assert.ok(!stranger.data.some((a) => a.id === "private-api-room"));
  const ownerState = await publicState("api-owner"),
    strangerState = await publicState("api-stranger"),
    privateTitle = ownerState.arenas.find(
      (a) => a.id === "private-api-room",
    )!.title;
  assert.ok(
    findSimilarMarkets(privateTitle, ownerState.arenas).some(
      (match) => match.id === "private-api-room",
    ),
  );
  assert.ok(
    !findSimilarMarkets(privateTitle, strangerState.arenas).some(
      (match) => match.id === "private-api-room",
    ),
  );
  assert.ok(!("invite" in owner.data[0]));
  await assert.rejects(() =>
    createDeveloperKey("api-owner", "Forbidden scope", ["wallet:sign"]),
  );
  await revokeDeveloperKey("api-stranger", key.id);
  assert.equal((await listDeveloperKeys("api-owner")).length, 1);
  await revokeDeveloperKey("api-owner", key.id);
  await assert.rejects(() =>
    authenticateDeveloper(`Bearer ${key.token}`, "arenas:read"),
  );
  const expired = await createDeveloperKey("api-owner", "Expired key", [
    "profile:read",
  ]);
  await mutate((s) => {
    s.developerKeys![0].expires = 0;
  });
  await assert.rejects(() =>
    authenticateDeveloper(`Bearer ${expired.token}`, "profile:read"),
  );
});
