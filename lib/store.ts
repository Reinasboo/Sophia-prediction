import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
const dir = process.env.SOPHIA_DATA_DIR || ".data";
const secretPath = join(dir, "local-secret");
if (!process.env.SOPHIA_SECRET) {
  mkdirSync(dir, { recursive: true });
  if (!existsSync(secretPath))
    writeFileSync(secretPath, randomBytes(32).toString("hex"), { mode: 0o600 });
}
const key = createHash("sha256")
  .update(process.env.SOPHIA_SECRET || readFileSync(secretPath, "utf8"))
  .digest();
export { db, readState, mutate, storageKind } from "./database";
import { db } from "./database";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function seal(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64",
  );
}
export function unseal<T>(value: string): T {
  const b = Buffer.from(value, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  decipher.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(b.subarray(28)),
      decipher.final(),
    ]).toString(),
  );
}
export async function rateLimit(key: string, limit = 80, window = 60000) {
  const now = Date.now();
  const row = await db
    .prepare(
      "INSERT INTO rate_limits AS limits(key,count,window_start) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN limits.window_start<? THEN 1 ELSE limits.count+1 END,window_start=CASE WHEN limits.window_start<? THEN excluded.window_start ELSE limits.window_start END RETURNING count",
    )
    .get(key, now, now - window, now - window);
  if (Number(row!.count) > limit)
    throw Error("Too many requests. Please try again in a minute.");
}
