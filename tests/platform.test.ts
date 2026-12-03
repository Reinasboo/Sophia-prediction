import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, generateKeyPairSync, sign } from "node:crypto";
import { verifyTelegram, verifyDiscord } from "../lib/platform";
test("Telegram validates HMAC and rejects stale or modified identities", () => {
  const token = "test-bot-token";
  const params = new URLSearchParams({
    auth_date: "1000",
    user: JSON.stringify({ id: 123, first_name: "Alice" }),
    chat_instance: "test-room",
  });
  const check = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const key = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", key).update(check).digest("hex"));
  assert.equal(verifyTelegram(params.toString(), token, 1001).name, "Alice");
  assert.throws(() => verifyTelegram(params.toString(), token, 1400));
  params.set("user", JSON.stringify({ id: 999, first_name: "Intruder" }));
  assert.throws(() => verifyTelegram(params.toString(), token, 1001));
});
test("Discord interaction signatures bind the body and timestamp", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const raw = '{"type":1}',
    ts = "1000";
  const signature = sign(null, Buffer.from(ts + raw), privateKey).toString(
    "hex",
  );
  const pub = publicKey
    .export({ format: "der", type: "spki" })
    .subarray(-32)
    .toString("hex");
  assert.equal(verifyDiscord(raw, signature, ts, pub, 1001), true);
  assert.equal(verifyDiscord('{"type":2}', signature, ts, pub, 1001), false);
  assert.equal(verifyDiscord(raw, signature, ts, pub, 1400), false);
});
