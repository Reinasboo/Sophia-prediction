import type { NextRequest } from "next/server";
import { db, hash, readState } from "./store";
import { canonicalProfile } from "./domain";
export async function sessionUser(req: NextRequest) {
  const token = req.cookies.get("sophia-session")?.value;
  if (!token) return undefined;
  const user = (
    (await db
      .prepare("SELECT user_id FROM sessions WHERE token=? AND expires>?")
      .get(hash(token), Date.now())) as { user_id: string } | undefined
  )?.user_id;
  return user ? canonicalProfile(await readState(), user) : undefined;
}
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const appId = process.env.DISCORD_CLIENT_ID;
    return (
      parsed.host === req.headers.get("host") ||
      (!!appId &&
        /^\d+$/.test(appId) &&
        parsed.origin === `https://${appId}.discordsays.com`)
    );
  } catch {
    return false;
  }
}
