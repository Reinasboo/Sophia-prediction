import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseConnectionString } from "../lib/database-config";
test("a raw separate database password overrides the URI password with correct encoding", () => {
  const password = "test:p@ss/#?%word";
  const result = databaseConnectionString({
    DATABASE_URL:
      "postgresql://postgres.project:old@pooler.example:5432/postgres",
    DATABASE_PASSWORD: password,
  });
  const parsed = new URL(result!);
  assert.equal(decodeURIComponent(parsed.password), password);
  assert.equal(parsed.hostname, "pooler.example");
  assert.equal(parsed.username, "postgres.project");
  assert.equal(databaseConnectionString({}), undefined);
  assert.throws(() =>
    databaseConnectionString({ DATABASE_URL: "https://example.com" }),
  );
});
