import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { seed } from "./seed";
import type { State } from "./domain";
import { databaseConnectionString } from "./database-config";
const remote = !!process.env.DATABASE_URL;
type RuntimeDatabase = {
  local?: DatabaseSync;
  pg?: ReturnType<typeof postgres>;
  ready?: Promise<void>;
};
const globals = globalThis as unknown as { sophiaStorage?: RuntimeDatabase };
const storage = (globals.sophiaStorage ??= {});

/**
 * Serverless instances can freeze mid-request or keep a pooled socket the pooler has
 * dropped. A query on such a connection never returns, and with a small pool every later
 * request in the instance waits for the function timeout. Bound every remote query, and
 * on a timeout discard the pool so the next query opens a fresh connection.
 */
const QUERY_TIMEOUT_MS = 12_000;
async function bounded<T>(work: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              Error("The database did not respond in time. Please try again."),
            ),
          QUERY_TIMEOUT_MS,
        );
      }),
    ]);
  } catch (error) {
    if (
      /did not respond in time|CONNECTION_(CLOSED|ENDED|DESTROYED)|ECONNRESET/i.test(
        String(error),
      )
    ) {
      const stale = storage.pg;
      storage.pg = undefined;
      storage.ready = undefined;
      stale?.end({ timeout: 0 }).catch(() => {});
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
const tables = [
  "app_state",
  "sessions",
  "challenges",
  "rate_limits",
  "state_revision",
  "platform_accounts",
  "platform_updates",
  "platform_links",
];
function qualified(query: string) {
  for (const name of tables)
    query = query.replace(
      new RegExp(`\\b${name}\\b`, "g"),
      `sophia_private.runtime_${name}`,
    );
  let i = 0;
  return query.replace(/\?/g, () => `$${++i}`);
}
export const storageKind = remote ? "postgres" : "sqlite";
async function initialize() {
  if (storage.ready) return storage.ready;
  storage.ready = (async () => {
    if (remote) {
      if (!process.env.SOPHIA_SECRET || process.env.SOPHIA_SECRET.length < 32)
        throw Error(
          "PostgreSQL mode requires a stable SOPHIA_SECRET of at least 32 characters",
        );
      storage.pg ??= postgres(databaseConnectionString()!, {
        // Several connections per instance: one slow transaction must not queue every
        // other request sharing the instance.
        max: process.env.VERCEL ? 3 : 5,
        ssl: process.env.DATABASE_SSL === "disable" ? false : "require",
        connect_timeout: 15,
        idle_timeout: process.env.VERCEL ? 5 : 20,
        max_lifetime: process.env.VERCEL ? 300 : 1800,
        prepare: false,
      });
      await storage.pg.begin(async (tx) => {
        await tx.unsafe("SELECT pg_advisory_xact_lock(1397706824)");
        const ready = await tx.unsafe(
          "SELECT to_regclass('sophia_private.runtime_schema_meta') AS ready",
        );
        if (ready[0]?.ready) {
          const version = await tx.unsafe(
            "SELECT version FROM sophia_private.runtime_schema_meta WHERE id=1",
          );
          if (Number(version[0]?.version) >= 1) return;
        }
        await tx.unsafe("CREATE SCHEMA IF NOT EXISTS sophia_private");
        await tx.unsafe(
          "CREATE TABLE IF NOT EXISTS sophia_private.runtime_platform_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,platform TEXT NOT NULL,external_id TEXT,external_name TEXT,expires BIGINT NOT NULL,confirmed INTEGER NOT NULL DEFAULT 0)",
        );
        await tx.unsafe(
          `CREATE TABLE IF NOT EXISTS sophia_private.runtime_app_state(id INTEGER PRIMARY KEY CHECK(id=1),json JSONB NOT NULL);CREATE TABLE IF NOT EXISTS sophia_private.runtime_sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires BIGINT NOT NULL);CREATE TABLE IF NOT EXISTS sophia_private.runtime_challenges(token TEXT PRIMARY KEY,message TEXT NOT NULL,expires BIGINT NOT NULL);CREATE TABLE IF NOT EXISTS sophia_private.runtime_rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,window_start BIGINT NOT NULL);CREATE TABLE IF NOT EXISTS sophia_private.runtime_state_revision(id INTEGER PRIMARY KEY CHECK(id=1),version BIGINT NOT NULL);CREATE TABLE IF NOT EXISTS sophia_private.runtime_platform_accounts(platform TEXT NOT NULL,external_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(platform,external_id));CREATE TABLE IF NOT EXISTS sophia_private.runtime_platform_updates(id TEXT PRIMARY KEY,created_at BIGINT NOT NULL);REVOKE ALL ON ALL TABLES IN SCHEMA sophia_private FROM PUBLIC;`,
        );
        await tx.unsafe(
          `DO $$ DECLARE t text; r text; BEGIN FOREACH t IN ARRAY ARRAY['app_state','sessions','challenges','rate_limits','state_revision','platform_accounts','platform_updates','platform_links'] LOOP EXECUTE format('ALTER TABLE sophia_private.runtime_%I ENABLE ROW LEVEL SECURITY',t); FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP EXECUTE format('REVOKE ALL ON TABLE sophia_private.runtime_%I FROM %I',t,r); END LOOP; END LOOP; END $$;`,
        );
        await tx.unsafe(
          "INSERT INTO sophia_private.runtime_app_state VALUES(1,$1::jsonb) ON CONFLICT DO NOTHING",
          [JSON.stringify(seed())],
        );
        await tx.unsafe(
          "INSERT INTO sophia_private.runtime_state_revision VALUES(1,1) ON CONFLICT DO NOTHING",
        );
        await tx.unsafe(
          "CREATE TABLE IF NOT EXISTS sophia_private.runtime_schema_meta(id INTEGER PRIMARY KEY,version INTEGER NOT NULL);ALTER TABLE sophia_private.runtime_schema_meta ENABLE ROW LEVEL SECURITY;REVOKE ALL ON sophia_private.runtime_schema_meta FROM PUBLIC;INSERT INTO sophia_private.runtime_schema_meta VALUES(1,1) ON CONFLICT(id) DO UPDATE SET version=1",
        );
      });
    } else {
      const dir = process.env.SOPHIA_DATA_DIR || ".data";
      mkdirSync(dir, { recursive: true });
      storage.local ??= new DatabaseSync(join(dir, "sophia.sqlite"));
      storage.local.exec(
        "CREATE TABLE IF NOT EXISTS platform_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,platform TEXT NOT NULL,external_id TEXT,external_name TEXT,expires INTEGER NOT NULL,confirmed INTEGER NOT NULL DEFAULT 0)",
      );
      storage.local.exec(
        "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS app_state(id INTEGER PRIMARY KEY CHECK(id=1),json TEXT NOT NULL);CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS challenges(token TEXT PRIMARY KEY,message TEXT NOT NULL,expires INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,window_start INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS state_revision(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS platform_accounts(platform TEXT,external_id TEXT,user_id TEXT,PRIMARY KEY(platform,external_id));CREATE TABLE IF NOT EXISTS platform_updates(id TEXT PRIMARY KEY,created_at INTEGER NOT NULL);INSERT OR IGNORE INTO state_revision VALUES(1,1);",
      );
      const columns = storage.local
        .prepare("PRAGMA table_info(rate_limits)")
        .all() as { name: string }[];
      if (columns.some((c) => c.name === "window"))
        storage.local.exec(
          "ALTER TABLE rate_limits RENAME COLUMN window TO window_start",
        );
      if (!storage.local.prepare("SELECT id FROM app_state WHERE id=1").get())
        storage.local
          .prepare("INSERT INTO app_state VALUES(1,?)")
          .run(JSON.stringify(seed()));
    }
  })();
  try {
    await storage.ready;
  } catch (e) {
    storage.ready = undefined;
    throw e;
  }
}
export const db = {
  prepare(query: string) {
    return {
      async all(...values: (string | number)[]) {
        await initialize();
        if (remote)
          return (await bounded(() =>
            storage.pg!.unsafe(qualified(query), values),
          )) as Record<string, unknown>[];
        return storage.local!.prepare(query).all(...values);
      },
      async get(...values: (string | number)[]) {
        await initialize();
        if (remote)
          return (
            await bounded(() => storage.pg!.unsafe(qualified(query), values))
          )[0] as Record<string, unknown> | undefined;
        return storage.local!.prepare(query).get(...values);
      },
      async run(...values: (string | number)[]) {
        await initialize();
        if (remote) {
          let q = qualified(query);
          if (/INSERT OR IGNORE/i.test(q))
            q =
              q.replace(/INSERT OR IGNORE/i, "INSERT") +
              " ON CONFLICT DO NOTHING";
          await bounded(() => storage.pg!.unsafe(q, values));
          return;
        }
        storage.local!.prepare(query).run(...values);
      },
    };
  },
  async exec(query: string) {
    await initialize();
    if (remote) await storage.pg!.unsafe(qualified(query));
    else storage.local!.exec(query);
  },
};
function decode(value: unknown): State {
  const state =
    typeof value === "string" ? JSON.parse(value) : structuredClone(value);
  state.leagues ??= [];
  return state;
}
export async function readState() {
  const row = await db.prepare("SELECT json FROM app_state WHERE id=1").get();
  return decode(row!.json);
}
export async function mutate<T>(fn: (state: State) => T): Promise<T> {
  await initialize();
  if (remote) {
    const result = await bounded(() =>
      storage.pg!.begin(async (tx) => {
        // Fail fast instead of queueing behind a stuck lock, and let Postgres end this
        // transaction if the instance freezes while holding the state row.
        await tx.unsafe(
          "SET LOCAL lock_timeout = '8s'; SET LOCAL statement_timeout = '10s'; SET LOCAL idle_in_transaction_session_timeout = '10s'",
        );
        const rows = await tx.unsafe(
          "SELECT json FROM sophia_private.runtime_app_state WHERE id=1 FOR UPDATE",
        );
        const state = decode(rows[0].json);
        const out = fn(state);
        await tx.unsafe(
          "UPDATE sophia_private.runtime_app_state SET json=$1::jsonb WHERE id=1",
          [JSON.stringify(state)],
        );
        await tx.unsafe(
          "UPDATE sophia_private.runtime_state_revision SET version=version+1 WHERE id=1",
        );
        return out;
      }),
    );
    return result as T;
  }
  const local = storage.local!;
  local.exec("BEGIN IMMEDIATE");
  try {
    const row = local.prepare("SELECT json FROM app_state WHERE id=1").get()!;
    const state = decode(row.json);
    const out = fn(state);
    local
      .prepare("UPDATE app_state SET json=? WHERE id=1")
      .run(JSON.stringify(state));
    local
      .prepare("UPDATE state_revision SET version=version+1 WHERE id=1")
      .run();
    local.exec("COMMIT");
    return out;
  } catch (e) {
    local.exec("ROLLBACK");
    throw e;
  }
}
