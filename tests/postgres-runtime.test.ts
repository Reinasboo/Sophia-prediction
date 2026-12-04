import { fundingFixture } from "./usdc-fixtures";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
process.env.DATABASE_URL = "postgres://test-runtime";
process.env.SOPHIA_SECRET = "test-only-stable-application-secret-32-plus";
const engine = new PGlite();
type PgQuery = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Record<string, unknown>[] }>;
  exec: (text: string) => Promise<unknown>;
};
const executor = (db: PgQuery) => async (text: string, values?: unknown[]) => {
  if (!values?.length && text.split(";").filter((s) => s.trim()).length > 1) {
    await db.exec(text);
    return [];
  }
  return (await db.query(text, values)).rows;
};
Object.assign(globalThis, {
  sophiaStorage: {
    pg: {
      unsafe: executor(engine),
      begin: async (
        fn: (tx: { unsafe: ReturnType<typeof executor> }) => Promise<unknown>,
      ) => engine.transaction(async (tx) => fn({ unsafe: executor(tx) })),
    },
  },
});
const { db, mutate, readState, storageKind } = await import("../lib/database");
const { act, publicState } = await import("../lib/services");
const { rateLimit } = await import("../lib/store");
test("PostgreSQL runtime uses the same persistent services and transactional rollback", async () => {
  assert.equal(storageKind, "postgres");
  await rateLimit("pg-limit", 1);
  await assert.rejects(() => rateLimit("pg-limit", 1), /Too many/);
  await mutate((s) =>
    s.profiles.push({
      id: "pg-user",
      name: "Postgres test forecaster",
      bio: "",
      points: 1000,
      joined: new Date().toISOString(),
    }),
  );
  await db
    .prepare("INSERT INTO sessions VALUES(?,?,?)")
    .run("test-token", "pg-user", Date.now() + 10000);
  const session = await db
    .prepare("SELECT user_id FROM sessions WHERE token=? AND expires>?")
    .get("test-token", Date.now());
  assert.equal(session!.user_id, "pg-user");
  const before = (await readState()).profiles.find(
    (p) => p.id === "pg-user",
  )!.points;
  await assert.rejects(
    () =>
      mutate((s) => {
        s.profiles.find((p) => p.id === "pg-user")!.points = 0;
        throw Error("Rollback requested");
      }),
    /Rollback requested/,
  );
  assert.equal(
    (await readState()).profiles.find((p) => p.id === "pg-user")!.points,
    before,
  );
  const arena = (await act("pg-user", "create", {
    title: "Will PostgreSQL persist this private arena?",
    description:
      "An application service running against the remote storage adapter.",
    category: "Other",
    group: "Database test group",
    visibility: "private",
    forecastVisibility: "sealed",
    source: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The transaction is durably committed to PostgreSQL.",
    noCondition: "The transaction rolls back or does not persist.",
    resolutionSource: "PostgreSQL transactional record",
  })) as { id: string };
  await act("pg-user", "predict", {
    ...(await fundingFixture("pg-user", arena.id, "YES", "10")),
    arenaId: arena.id,
    side: "YES",
    confidence: 90,
    reason: "The database transaction has a deterministic commit boundary.",
    stake: 100,
  });
  assert.equal(
    (await publicState("pg-user")).predictions.find(
      (p) => p.arenaId === arena.id,
    )!.revealed,
    undefined,
  );
  assert.equal(
    (await readState()).profiles.find((p) => p.id === "pg-user")!.points,
    1000,
  );
  const revision = await db
    .prepare("SELECT version FROM state_revision WHERE id=1")
    .get();
  assert.ok(Number(revision!.version) > 1);
  await engine.close();
});
