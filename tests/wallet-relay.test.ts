import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import nacl from "tweetnacl";
import bs58 from "bs58";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-relay-"));
process.env.APP_URL = "https://sophia.test";
delete process.env.DATABASE_URL;
const relay = await import("../lib/wallet-relay");

/** A stand-in for the Phantom app: it decrypts Sophia's request and replies the same way. */
function fakeWallet() {
  const box = nacl.box.keyPair();
  const signer = nacl.sign.keyPair();
  return {
    box,
    signer,
    address: bs58.encode(signer.publicKey),
    shared(dappPublic: string) {
      return nacl.box.before(bs58.decode(dappPublic), box.secretKey);
    },
    reply(redirect: string, dappPublic: string, body: unknown, withKey = false) {
      const url = new URL(redirect);
      const { nonce, payload } = relay.encryptPayload(body, this.shared(dappPublic));
      if (withKey)
        url.searchParams.set("phantom_encryption_public_key", bs58.encode(box.publicKey));
      url.searchParams.set("nonce", nonce);
      url.searchParams.set("data", payload);
      return url.searchParams;
    },
  };
}

test("a mobile wallet connects and signs through the encrypted relay", async () => {
  const wallet = fakeWallet();
  const started = await relay.startRelay("user-a", "phantom");
  const connect = new URL(started.url);
  assert.equal(connect.origin + connect.pathname, "https://phantom.app/ul/v1/connect");
  assert.equal(connect.searchParams.get("cluster"), "devnet");
  const dappPublic = connect.searchParams.get("dapp_encryption_public_key")!;
  const redirect = connect.searchParams.get("redirect_link")!;
  assert.ok(redirect.startsWith("https://sophia.test/api/wallet/relay/callback"));
  assert.equal(started.scan, `https://sophia.test/api/wallet/relay/go/${started.id}`);

  // Another user cannot read this relay.
  await assert.rejects(() => relay.relayStatus("user-b", started.id), /expired/);
  assert.equal((await relay.relayStatus("user-a", started.id)).status, "waiting");

  await relay.completeRelay(
    wallet.reply(redirect, dappPublic, { public_key: wallet.address, session: "s1" }, true),
  );
  const connected = await relay.relayStatus("user-a", started.id);
  assert.equal(connected.status, "done");
  assert.equal(connected.publicKey, wallet.address);
  assert.equal(JSON.stringify(connected).includes("s1"), false, "session stays server-side");

  const message = new TextEncoder().encode("Sophia wallet verification\nNonce: 1");
  const request = new URL(
    (await relay.requestRelaySignature("user-a", started.id, "signMessage", message)).url,
  );
  assert.equal(request.pathname, "/ul/v1/signMessage");
  const opened = relay.decryptPayload<{ message: string; session: string }>(
    request.searchParams.get("payload")!,
    request.searchParams.get("nonce")!,
    wallet.shared(dappPublic),
  );
  assert.deepEqual(bs58.decode(opened.message), message);
  assert.equal(opened.session, "s1");

  // A stale response for the earlier connect step is refused.
  await assert.rejects(
    () =>
      relay.completeRelay(
        wallet.reply(redirect, dappPublic, { public_key: wallet.address, session: "s2" }, true),
      ),
    /out of date/,
  );

  const signature = nacl.sign.detached(message, wallet.signer.secretKey);
  await relay.completeRelay(
    wallet.reply(request.searchParams.get("redirect_link")!, dappPublic, {
      signature: bs58.encode(signature),
    }),
  );
  const signed = await relay.relayStatus("user-a", started.id);
  assert.deepEqual(signed.result, Array.from(signature));
});

test("a declined wallet request reports a plain reason and nothing else", async () => {
  const started = await relay.startRelay("user-c", "solflare");
  const connect = new URL(started.url);
  assert.equal(connect.origin, "https://solflare.com");
  const callback = new URL(connect.searchParams.get("redirect_link")!);
  callback.searchParams.set("errorCode", "4001");
  callback.searchParams.set("errorMessage", "User rejected the request.");
  await relay.completeRelay(callback.searchParams);
  const status = await relay.relayStatus("user-c", started.id);
  assert.equal(status.status, "error");
  assert.match(status.error!, /declined/);
  assert.equal(status.publicKey, undefined);
});

test("tampered or forged wallet replies are rejected", async () => {
  const wallet = fakeWallet();
  const started = await relay.startRelay("user-d", "phantom");
  const connect = new URL(started.url);
  const dappPublic = connect.searchParams.get("dapp_encryption_public_key")!;
  const params = wallet.reply(
    connect.searchParams.get("redirect_link")!,
    dappPublic,
    { public_key: wallet.address, session: "s" },
    true,
  );
  const data = bs58.decode(params.get("data")!);
  data[0] ^= 1;
  params.set("data", bs58.encode(data));
  await assert.rejects(() => relay.completeRelay(params), /decrypted/);
  params.set("rid", "00000000-0000-0000-0000-000000000000");
  await assert.rejects(() => relay.completeRelay(params), /expired/);
});
