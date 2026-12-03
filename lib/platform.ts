import {
  createHmac,
  timingSafeEqual,
  createPublicKey,
  verify,
} from "node:crypto";
import { db, mutate, hash } from "./store";
import { randomUUID } from "node:crypto";
import { readState } from "./store";
import { canonicalProfile } from "./domain";
export function verifyTelegram(
  initData: string,
  token: string,
  now = Math.floor(Date.now() / 1000),
) {
  const params = new URLSearchParams(initData);
  const received = params.get("hash");
  if (!received || !/^[a-f0-9]{64}$/.test(received))
    throw Error("Invalid Telegram signature");
  params.delete("hash");
  const check = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  if (!timingSafeEqual(expected, Buffer.from(received, "hex")))
    throw Error("Invalid Telegram signature");
  const date = Number(params.get("auth_date"));
  if (!Number.isSafeInteger(date) || date > now + 30 || now - date > 300)
    throw Error("Telegram authentication expired");
  const user = JSON.parse(params.get("user") || "{}");
  if (!Number.isSafeInteger(user.id) || !user.first_name)
    throw Error("Invalid Telegram identity");
  return {
    id: String(user.id),
    name: String(user.first_name + " " + (user.last_name || ""))
      .trim()
      .slice(0, 40),
    chatInstance: params.get("chat_instance"),
  };
}
export function verifyDiscord(
  raw: string,
  signature: string,
  timestamp: string,
  publicKey: string,
  now = Math.floor(Date.now() / 1000),
) {
  if (
    !/^[a-f\d]{128}$/i.test(signature) ||
    !/^[a-f\d]{64}$/i.test(publicKey) ||
    !/^\d+$/.test(timestamp) ||
    Math.abs(now - Number(timestamp)) > 300
  )
    return false;
  const key = createPublicKey({
    key: Buffer.concat([
      Buffer.from("302a300506032b6570032100", "hex"),
      Buffer.from(publicKey, "hex"),
    ]),
    format: "der",
    type: "spki",
  });
  return verify(
    null,
    Buffer.from(timestamp + raw),
    key,
    Buffer.from(signature, "hex"),
  );
}
export async function platformUser(
  platform: "telegram" | "discord",
  externalId: string,
  name: string,
) {
  const existing = (await db
    .prepare(
      "SELECT user_id FROM platform_accounts WHERE platform=? AND external_id=?",
    )
    .get(platform, externalId)) as { user_id: string } | undefined;
  if (existing) return canonicalProfile(await readState(), existing.user_id);
  const id = randomUUID();
  await mutate((s) =>
    s.profiles.push({
      id,
      name,
      bio: "",
      points: 1000,
      joined: new Date().toISOString(),
    }),
  );
  await db
    .prepare("INSERT INTO platform_accounts VALUES(?,?,?)")
    .run(platform, externalId, id);
  return id;
}
