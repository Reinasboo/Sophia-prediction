import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";
if (process.env.DATABASE_URL)
  throw Error("Fixture cleanup is restricted to the local SQLite workspace.");
const dataDir = resolve(process.env.SOPHIA_DATA_DIR || ".data");
const sourceFile = resolve(dataDir, "sophia.sqlite");
if (!existsSync(sourceFile)) {
  console.log("No local data to clean.");
  process.exit(0);
}
const backupFile = resolve(
  dataDir,
  `before-test-fixture-cleanup-${Date.now()}.sqlite`,
);
if (!backupFile.startsWith(dataDir + sep))
  throw Error("Backup path escaped the local data directory.");
const source = new DatabaseSync(sourceFile);
await backup(source, backupFile);
source.close();
const { mutate, db } = await import("../lib/store");
const result = await mutate((s) => {
  const testNames = new Set([
    "API Alice",
    "API Bob",
    "Wallet test owner",
    "Fresh temporary profile",
    "Realtime Alice",
    "Realtime Bob",
  ]);
  const candidates = new Set(
    s.profiles
      .filter(
        (p) =>
          !p.sample &&
          (/^Test forecaster \d+$/.test(p.name) || testNames.has(p.name)),
      )
      .map((p) => p.id),
  );
  const disposable = new Set(
    s.arenas
      .filter(
        (a) =>
          !a.sample &&
          candidates.has(a.creatorId) &&
          a.members.every((id) => candidates.has(id)),
      )
      .map((a) => a.id),
  );
  const kept = s.arenas.filter((a) => !disposable.has(a.id));
  const referenced = new Set(kept.flatMap((a) => [a.creatorId, ...a.members]));
  for (const g of s.groups) g.members.forEach((id) => referenced.add(id));
  const deletedUsers = new Set(
    [...candidates].filter((id) => !referenced.has(id)),
  );
  const before = { arenas: s.arenas.length, profiles: s.profiles.length };
  s.arenas = kept;
  s.predictions = s.predictions.filter((p) => !disposable.has(p.arenaId));
  s.activity = s.activity.filter(
    (e) =>
      !deletedUsers.has(e.userId) && (!e.arenaId || !disposable.has(e.arenaId)),
  );
  s.templates = s.templates.filter(
    (t) => !deletedUsers.has(t.userId) && !disposable.has(t.arena.id),
  );
  s.profiles = s.profiles.filter((p) => !deletedUsers.has(p.id));
  s.battles = s.battles.filter((b) => !disposable.has(b.arenaId));
  s.leagues = s.leagues.filter((l) => !deletedUsers.has(l.creatorId));
  return {
    profilesRemoved: before.profiles - s.profiles.length,
    arenasRemoved: before.arenas - s.arenas.length,
    userIds: [...deletedUsers],
  };
});
for (const id of result.userIds)
  await db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
console.log(
  JSON.stringify({
    backupCreated: true,
    profilesRemoved: result.profilesRemoved,
    arenasRemoved: result.arenasRemoved,
    preservedOtherRecords: true,
  }),
);
