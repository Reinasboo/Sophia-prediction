import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seed } from "../lib/seed";
import { workspaceView } from "../lib/workspace-view";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-workspace-"));
const { act, publicState, createSchema } = await import("../lib/services");
const { mutate, readState } = await import("../lib/store");

test("default workspace excludes learning fixtures across discovery, people, reputation, groups and activity", () => {
  const source = seed();
  const view = workspaceView(source);
  for (const name of [
    "arenas",
    "profiles",
    "predictions",
    "groups",
    "battles",
    "activity",
  ] as const)
    assert.equal(view[name].length, 0, name);
  assert.equal(workspaceView(source, true).arenas.length, 8);
  assert.equal(
    source.arenas.length,
    8,
    "filtering never deletes persisted examples",
  );
});
test("examples are opt-in and read-only; remixes become independent real rooms", async () => {
  await mutate((s) =>
    s.profiles.push({
      id: "real-forecaster",
      name: "Real forecaster",
      bio: "",
      points: 1000,
      joined: new Date().toISOString(),
    }),
  );
  const before = await publicState("real-forecaster");
  assert.equal(before.arenas.length, 0);
  assert.equal(before.profiles.length, 1);
  const example = (await publicState("real-forecaster", true)).arenas[0];
  for (const action of ["join", "predict", "path", "evidence", "oracle-create"])
    await assert.rejects(
      () => act("real-forecaster", action, { arenaId: example.id }),
      /read-only/,
    );
  await assert.rejects(
    () => act("real-forecaster", "join-invite", { code: example.invite }),
    /read-only/,
  );
  await assert.rejects(
    () => act("real-forecaster", "group-join", { id: "contrarians" }),
    /read-only/,
  );
  const remix = (await act("real-forecaster", "fork", {
    arenaId: example.id,
  })) as { id: string };
  const view = await publicState("real-forecaster");
  assert.deepEqual(
    view.arenas.map((a) => a.id),
    [remix.id],
  );
  assert.equal(view.arenas[0].sample, false);
  assert.equal(view.arenas[0].snapshot, undefined);
  assert.deepEqual(view.arenas[0].evidence, []);
  assert.equal(view.activity.length, 1);
  assert.equal(view.rankings.length, 1);
  assert.ok(
    !(await readState()).arenas
      .find((a) => a.id === example.id)!
      .members.includes("real-forecaster"),
  );
});
test("creation rejects identical YES and NO agreements at the server boundary", () => {
  const example = seed().arenas[0];
  const result = createSchema.safeParse({
    ...example,
    source: "original",
    yesCondition: "An identical outcome condition.",
    noCondition: "An identical outcome condition.",
  });
  assert.equal(result.success, false);
  if (!result.success)
    assert.ok(result.error.issues.some((i) => i.path.includes("noCondition")));
});
