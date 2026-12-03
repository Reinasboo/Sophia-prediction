import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("Supabase target migration executes, protects original forecasts, and isolates sealed payloads", async () => {
  const db = new PGlite();
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;",
  );
  await db.exec(readFileSync("supabase/migrations/001_sophia.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/002_runtime.sql", "utf8"));
  await db.exec(
    readFileSync("supabase/migrations/003_account_links.sql", "utf8"),
  );
  const tables = await db.query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname='public'",
  );
  assert.ok(tables.rows.length >= 30);
  const a = "11111111-1111-4111-8111-111111111111",
    b = "22222222-2222-4222-8222-222222222222";
  await db.query("insert into profiles(id,display_name) values($1,$2)", [
    a,
    "Test Alice",
  ]);
  await db.query(
    "insert into arenas(id,creator_id,title,description,category,source,visibility,status,yes_condition,no_condition,resolution_source,commitment_deadline,resolution_deadline,minimum_participants) values($1,$2,'Test question','Description','Other','private','private','COMMITMENT_OPEN','YES condition','NO condition','Official source',now()+interval '1 hour',now()+interval '2 hours',2)",
    [b, a],
  );
  await db.query(
    "insert into predictions(arena_id,profile_id,commitment_hash,points_committed) values($1,$2,$3,100)",
    [b, a, "a".repeat(64)],
  );
  await assert.rejects(
    () => db.exec("update predictions set commitment_hash=repeat('b',64)"),
    /immutable/,
  );
  await db.exec("set role anon");
  const privateRows = await db.query("select * from arenas");
  assert.equal(privateRows.rows.length, 0);
  await assert.rejects(
    () => db.exec("select * from sophia_private.sealed_predictions"),
    /permission denied/,
  );
  await assert.rejects(
    () => db.exec("select * from sophia_private.runtime_app_state"),
    /permission denied/,
  );
  await assert.rejects(
    () => db.exec("select * from sophia_private.runtime_platform_links"),
    /permission denied/,
  );
  await db.exec("reset role");
  await db.close();
});
