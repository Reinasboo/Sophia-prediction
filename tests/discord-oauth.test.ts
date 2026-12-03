import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-discord-"));
process.env.DISCORD_CLIENT_ID = "123456789";
process.env.DISCORD_CLIENT_SECRET = "test-only-oauth-secret";
const { POST: start } = await import("../app/api/platform/discord/state/route");
const { POST: exchange } =
  await import("../app/api/platform/discord/token/route");
const { sameOrigin } = await import("../lib/auth");
test("Discord authentication binds a single-use PKCE verifier to its browser and trusted Activity origin", async () => {
  assert.equal(
    sameOrigin(
      new NextRequest("https://app.example/api", {
        headers: {
          host: "app.example",
          origin: "https://123456789.discordsays.com",
        },
      }),
    ),
    true,
  );
  assert.equal(
    sameOrigin(
      new NextRequest("https://app.example/api", {
        headers: {
          host: "app.example",
          origin: "https://attacker.discordsays.com",
        },
      }),
    ),
    false,
  );
  const r = await start(
    new NextRequest("https://app.example/api/platform/discord/state", {
      method: "POST",
      headers: {
        host: "app.example",
        origin: "https://123456789.discordsays.com",
      },
    }),
  );
  assert.equal(r.status, 200);
  const { state, challenge } = await r.json();
  assert.match(state, /^[a-f0-9]{48}$/);
  assert.match(challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.match(r.headers.get("set-cookie")!, /Partitioned/i);
  const original = globalThis.fetch;
  let tokenCalls = 0;
  globalThis.fetch = async (input, init) => {
    if (String(input).includes("/oauth2/token")) {
      tokenCalls++;
      const form = new URLSearchParams(String(init?.body));
      const { createHash } = await import("node:crypto");
      assert.equal(
        createHash("sha256")
          .update(form.get("code_verifier")!)
          .digest("base64url"),
        challenge,
      );
      return Response.json({ access_token: "test-access-token" });
    }
    return Response.json({ id: "987654321", username: "Verified forecaster" });
  };
  try {
    const request = (cookie: boolean) =>
      new NextRequest("https://app.example/api/platform/discord/token", {
        method: "POST",
        headers: {
          host: "app.example",
          origin: "https://123456789.discordsays.com",
          "content-type": "application/json",
          ...(cookie ? { cookie: `sophia-discord-state=${state}` } : {}),
        },
        body: JSON.stringify({ code: "test-oauth-code", state }),
      });
    assert.equal((await exchange(request(false))).status, 401);
    assert.equal(tokenCalls, 0);
    const verified = await exchange(request(true));
    assert.equal(verified.status, 200);
    assert.match(verified.headers.get("set-cookie")!, /HttpOnly/i);
    assert.match(verified.headers.get("set-cookie")!, /Partitioned/i);
    assert.equal((await exchange(request(true))).status, 401);
    assert.equal(tokenCalls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
