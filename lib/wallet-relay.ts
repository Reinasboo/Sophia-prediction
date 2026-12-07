import { randomBytes, randomUUID } from "node:crypto";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { db, hash, seal, unseal } from "./store";

/**
 * Wallet relay: connects Phantom or Solflare mobile wallets where no wallet is injected
 * into the page (Telegram Mini Apps, Discord Activities, mobile browsers), using the
 * wallets' published deeplink protocol.
 *
 * Sophia creates an ephemeral X25519 key pair per relay session. The wallet encrypts its
 * replies to that key and redirects to Sophia's callback, which decrypts them and stores
 * the result for the signed-in owner to collect. The relay never sees a wallet secret key:
 * it only carries the public key, message signatures and signed transactions the person
 * approved in their wallet. Records are sealed at rest and expire after 30 minutes.
 */
export const RELAY_PROVIDERS = {
  phantom: {
    name: "Phantom",
    base: "https://phantom.app/ul/v1",
    keyParam: "phantom_encryption_public_key",
  },
  solflare: {
    name: "Solflare",
    base: "https://solflare.com/ul/v1",
    keyParam: "solflare_encryption_public_key",
  },
} as const;
export type RelayProvider = keyof typeof RELAY_PROVIDERS;
export type RelayStep = "connect" | "signMessage" | "signTransaction";

export type RelayRecord = {
  id: string;
  userId: string;
  provider: RelayProvider;
  dappPublic: string;
  dappSecret: string;
  walletEncryptionKey?: string;
  session?: string;
  publicKey?: string;
  step: RelayStep;
  requestId: string;
  status: "waiting" | "done" | "error";
  result?: string;
  error?: string;
  /** The wallet link for the current step, served by the short QR redirect. */
  link?: string;
  expires: number;
};

const TTL = 30 * 60 * 1000;
const key = (id: string) => hash(`wallet-relay:${id}`);

async function save(record: RelayRecord) {
  await db
    .prepare("DELETE FROM challenges WHERE token=?")
    .run(key(record.id));
  await db
    .prepare("INSERT INTO challenges VALUES(?,?,?)")
    .run(key(record.id), seal(record), record.expires);
}

export async function loadRelay(id: string): Promise<RelayRecord | undefined> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined;
  const row = (await db
    .prepare("SELECT message,expires FROM challenges WHERE token=?")
    .get(key(id))) as { message: string; expires: number } | undefined;
  if (!row || Number(row.expires) < Date.now()) return undefined;
  return unseal<RelayRecord>(row.message);
}

async function ownedRelay(userId: string, id: string) {
  const record = await loadRelay(id);
  if (!record || record.userId !== userId)
    throw Error("This wallet connection expired. Connect your wallet again.");
  return record;
}

function appOrigin() {
  return (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
}

/** A short link for a QR code: scanning it on a phone opens the current wallet request. */
export function scanUrl(id: string) {
  return `${appOrigin()}/api/wallet/relay/go/${id}`;
}

function callbackUrl(record: RelayRecord) {
  const url = new URL(`${appOrigin()}/api/wallet/relay/callback`);
  url.searchParams.set("rid", record.id);
  url.searchParams.set("step", record.step);
  url.searchParams.set("req", record.requestId);
  return url.href;
}

function sharedSecret(record: RelayRecord, walletKey = record.walletEncryptionKey) {
  if (!walletKey) throw Error("The wallet has not connected yet");
  return nacl.box.before(bs58.decode(walletKey), bs58.decode(record.dappSecret));
}

export function encryptPayload(payload: unknown, shared: Uint8Array) {
  const nonce = nacl.randomBytes(24);
  const box = nacl.box.after(
    new TextEncoder().encode(JSON.stringify(payload)),
    nonce,
    shared,
  );
  return { nonce: bs58.encode(nonce), payload: bs58.encode(box) };
}

export function decryptPayload<T>(data: string, nonce: string, shared: Uint8Array): T {
  const opened = nacl.box.open.after(bs58.decode(data), bs58.decode(nonce), shared);
  if (!opened) throw Error("The wallet response could not be decrypted");
  return JSON.parse(new TextDecoder().decode(opened)) as T;
}

/** Start a relay session and return the wallet link that asks to connect. */
export async function startRelay(userId: string, provider: RelayProvider) {
  if (!(provider in RELAY_PROVIDERS)) throw Error("Unsupported wallet");
  const pair = nacl.box.keyPair();
  const record: RelayRecord = {
    id: randomUUID(),
    userId,
    provider,
    dappPublic: bs58.encode(pair.publicKey),
    dappSecret: bs58.encode(pair.secretKey),
    step: "connect",
    requestId: randomBytes(8).toString("hex"),
    status: "waiting",
    expires: Date.now() + TTL,
  };
  const url = new URL(`${RELAY_PROVIDERS[provider].base}/connect`);
  url.searchParams.set("app_url", appOrigin());
  url.searchParams.set("dapp_encryption_public_key", record.dappPublic);
  url.searchParams.set("redirect_link", callbackUrl(record));
  url.searchParams.set("cluster", "devnet");
  record.link = url.href;
  await save(record);
  return { id: record.id, url: url.href, scan: scanUrl(record.id) };
}

/** Ask the connected wallet to sign a message or a transaction; returns the wallet link. */
export async function requestRelaySignature(
  userId: string,
  id: string,
  step: "signMessage" | "signTransaction",
  bytes: Uint8Array,
) {
  const record = await ownedRelay(userId, id);
  if (!record.session || !record.publicKey)
    throw Error("Approve the wallet connection first");
  record.step = step;
  record.requestId = randomBytes(8).toString("hex");
  record.status = "waiting";
  record.result = undefined;
  record.error = undefined;
  record.expires = Date.now() + TTL;
  const body =
    step === "signMessage"
      ? { message: bs58.encode(bytes), session: record.session, display: "utf8" }
      : { transaction: bs58.encode(bytes), session: record.session };
  const { nonce, payload } = encryptPayload(body, sharedSecret(record));
  const url = new URL(`${RELAY_PROVIDERS[record.provider].base}/${step}`);
  url.searchParams.set("dapp_encryption_public_key", record.dappPublic);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("redirect_link", callbackUrl(record));
  url.searchParams.set("payload", payload);
  record.link = url.href;
  await save(record);
  return { url: url.href, scan: scanUrl(record.id) };
}

/** Handle the wallet's redirect. Unauthenticated: the unguessable relay id and request id bind it. */
export async function completeRelay(params: URLSearchParams) {
  const id = params.get("rid") || "";
  const record = await loadRelay(id);
  if (!record) throw Error("This wallet request expired. Start again in Sophia.");
  if (params.get("step") !== record.step || params.get("req") !== record.requestId)
    throw Error("This wallet response is out of date. Start again in Sophia.");
  const provider = RELAY_PROVIDERS[record.provider];
  const errorCode = params.get("errorCode");
  if (errorCode) {
    record.status = "error";
    record.error =
      errorCode === "4001"
        ? `You declined the request in ${provider.name}.`
        : params.get("errorMessage") || `${provider.name} could not complete the request.`;
    await save(record);
    return record;
  }
  const nonce = params.get("nonce") || "",
    data = params.get("data") || "";
  if (record.step === "connect") {
    const walletKey = params.get(provider.keyParam) || "";
    const reply = decryptPayload<{ public_key: string; session: string }>(
      data,
      nonce,
      sharedSecret(record, walletKey),
    );
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(reply.public_key) || !reply.session)
      throw Error("The wallet returned an invalid connection");
    record.walletEncryptionKey = walletKey;
    record.session = reply.session;
    record.publicKey = reply.public_key;
    record.result = reply.public_key;
  } else {
    const reply = decryptPayload<{ signature?: string; transaction?: string }>(
      data,
      nonce,
      sharedSecret(record),
    );
    const value = record.step === "signMessage" ? reply.signature : reply.transaction;
    if (!value) throw Error("The wallet returned an empty response");
    record.result = value;
  }
  record.status = "done";
  await save(record);
  return record;
}

/** What the signed-in owner may see: never the session or keys. */
export async function relayStatus(userId: string, id: string) {
  const record = await ownedRelay(userId, id);
  return {
    provider: record.provider,
    step: record.step,
    status: record.status,
    publicKey: record.publicKey,
    error: record.error,
    result:
      record.status !== "done"
        ? undefined
        : record.step === "signTransaction"
          ? Buffer.from(bs58.decode(record.result!)).toString("base64")
          : record.step === "signMessage"
            ? Array.from(bs58.decode(record.result!))
            : record.result,
  };
}
